import { createHash, randomBytes } from 'node:crypto';
import { compare, hash } from 'bcryptjs';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { db } from './db';
import { AppError } from './http';
import { loginName, passwordInput, strongPassword } from './credentials';

const secure = process.env.NODE_ENV === 'production';
const cookieName = secure ? '__Host-votify' : 'votify';
const digest = (input: string) => createHash('sha256').update(input).digest('hex');
const options = { httpOnly: true, secure, sameSite: 'lax', path: '/' } as const;
const safeFields = { id: true, name: true, nim: true, role: true, isActive: true, mustChangePassword: true, memberships: { select: { group: { select: { id: true, name: true } } } } } as const;
// Same work for unknown usernames as for valid ones.
const dummyHash = '$2b$12$C6UzMDM.H6dfI/f/IKcEe.9AAaeJu1uQpkWK9PN5oBJ5/X1Q.0duq';

export async function rateLimit(key: string, max: number, seconds: number) {
  const [{ count }] = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "expiresAt")
    VALUES (${digest(key)}, 1, clock_timestamp() + ${seconds} * INTERVAL '1 second')
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."expiresAt" <= clock_timestamp() THEN 1 ELSE LEAST("RateLimit"."count", ${max + 1}) + 1 END,
      "expiresAt" = CASE WHEN "RateLimit"."expiresAt" <= clock_timestamp() THEN EXCLUDED."expiresAt" ELSE "RateLimit"."expiresAt" END
    RETURNING "count"`;
  if (count > max) throw new AppError(429, 'Terlalu banyak percobaan. Coba lagi nanti.');
}

export async function currentUser() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const session = await db.session.findUnique({ where: { id: digest(token), expiresAt: { gt: new Date() } }, select: { user: { select: safeFields } } });
  return session?.user.isActive ? session.user : null;
}

type Role = 'VOTER' | 'ADMIN';
export async function requirePage(role?: Role) {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (user.mustChangePassword) redirect('/change-password');
  if (role && user.role !== role) redirect(user.role === 'ADMIN' ? '/admin' : '/dashboard');
  return user;
}

export async function requireUser(role?: Role, allowPasswordChange = false) {
  const user = await currentUser();
  if (!user) throw new AppError(401, 'Silakan masuk terlebih dahulu.');
  if (role && user.role !== role) throw new AppError(403, 'Akses ditolak.');
  if (user.mustChangePassword && !allowPasswordChange) throw new AppError(403, 'Ganti password sementara terlebih dahulu.');
  return user;
}

async function cookieSession(token: string, expiresAt: Date) {
  (await cookies()).set(cookieName, token, { ...options, expires: expiresAt });
}

export async function login(input: unknown, request: Request) {
  const credentials = z.object({ username: loginName, password: passwordInput }).safeParse(input);
  // Vercel overwrites this header. Do not trust proxy headers on other deployments.
  if (process.env.VERCEL) await rateLimit(`login-ip:${request.headers.get('x-vercel-forwarded-for') ?? 'unknown'}`, 80, 900);
  else await rateLimit('login-global', 240, 900);
  if (!credentials.success) throw new AppError(401, 'NIM/username atau password tidak valid.');
  const { username, password } = credentials.data;
  await rateLimit(`login-user:${username}`, 8, 900);
  const accounts = await db.user.findMany({ where: { OR: [{ nim: username }, { adminUsername: username }] }, select: { ...safeFields, passwordHash: true } });
  // A NIM may identify both an admin login and a separate voter account.
  const admin = accounts.find(account => account.role === 'ADMIN');
  const voter = accounts.find(account => account.role === 'VOTER');
  const validAdmin = await compare(password, admin?.passwordHash ?? dummyHash);
  const validVoter = await compare(password, voter?.passwordHash ?? dummyHash);
  const user = admin?.isActive && validAdmin ? admin : voter?.isActive && validVoter ? voter : null;
  if (!user) throw new AppError(401, 'NIM/username atau password tidak valid.');
  const token = randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000);
  const previous = (await cookies()).get(cookieName)?.value;
  await db.$transaction(async tx => {
    const found = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "User" WHERE id = ${user.id}::uuid AND "isActive" AND "passwordHash" = ${user.passwordHash} FOR SHARE`;
    if (!found.length) throw new AppError(401, 'NIM/username atau password tidak valid.');
    if (previous) await tx.session.deleteMany({ where: { id: digest(previous) } });
    await tx.session.create({ data: { id: digest(token), expiresAt, userId: user.id } });
  });
  await cookieSession(token, expiresAt);
  return { role: user.role, mustChangePassword: user.mustChangePassword };
}

export async function logout() {
  const store = await cookies();
  const token = store.get(cookieName)?.value;
  if (token) await db.session.deleteMany({ where: { id: digest(token) } });
  store.set(cookieName, '', { ...options, maxAge: 0 });
}

export async function changePassword(input: unknown) {
  const user = await requireUser(undefined, true);
  await rateLimit(`password:${user.id}`, 8, 900);
  const { currentPassword, newPassword } = z.object({ currentPassword: passwordInput, newPassword: strongPassword }).parse(input);
  const stored = await db.user.findUniqueOrThrow({ where: { id: user.id }, select: { passwordHash: true, adminUsername: true } });
  if (!(await compare(currentPassword, stored.passwordHash))) throw new AppError(400, 'Password saat ini tidak valid.');
  if (newPassword === currentPassword || newPassword === user.nim || newPassword === stored.adminUsername) throw new AppError(400, 'Pilih password baru yang berbeda.');
  const passwordHash = await hash(newPassword, 12);
  const token = randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000);
  await db.$transaction(async tx => {
    const updated = await tx.user.updateMany({ where: { id: user.id, passwordHash: stored.passwordHash, isActive: true }, data: { passwordHash, mustChangePassword: false } });
    if (!updated.count) throw new AppError(409, 'Kredensial berubah. Masuk kembali.');
    await tx.session.deleteMany({ where: { userId: user.id } });
    await tx.session.create({ data: { id: digest(token), expiresAt, userId: user.id } });
  });
  await cookieSession(token, expiresAt);
  return { role: user.role };
}
