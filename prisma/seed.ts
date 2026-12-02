import 'dotenv/config';
import { technofestDescription } from './technofest';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { hash } from 'bcryptjs';
import { z } from 'zod';
import { db } from '../lib/db';
import { loginName, nimSchema, strongPassword, temporaryPin } from '../lib/credentials';

const categories = [
  ['aktif', 'Aktif', '⚡', 'Mahasiswa yang dikenal aktif dalam kegiatan perkuliahan, organisasi, maupun aktivitas rombel.'],
  ['cantik', 'Cantik', '💗', 'Nominasi pilihan mahasiswa untuk kategori Si Paling Cantik.'],
  ['ganteng', 'Ganteng', '😎', 'Nominasi pilihan mahasiswa untuk kategori Si Paling Ganteng.'],
  ['overdue', 'Overdue', '📚', 'Mahasiswa yang dikenal memiliki cerita unik mengenai deadline tugas.'],
  ['wibu', 'Wibu', '🧅', 'Mahasiswa yang dikenal memiliki ketertarikan terhadap anime, manga, maupun budaya Jepang.'],
  ['nonchalant', 'Nonchalant', '🕶️', 'Mahasiswa yang dikenal memiliki pembawaan santai, tenang, dan tidak mudah panik.'],
  ['otw', 'OTW', '🏃', 'Mahasiswa yang terkenal dengan ungkapan OTW ketika ditunggu teman-temannya.'],
  ['couple-goals', 'Couple Goals', '💑', 'Nominasi dua mahasiswa sebagai pasangan atau duo pilihan peserta.'],
  ['prompt-engineer', 'Prompt Engineer', '🤖', 'Mahasiswa yang dikenal mahir menggunakan AI dan menyusun prompt.'],
] as const;

async function main() {
  const adminUsername = loginName.parse(process.env.ADMIN_USERNAME);
  const adminAccount = await db.user.findUnique({ where: { adminUsername }, select: { id: true } });
  const adminPassword = adminAccount ? undefined : strongPassword.parse(process.env.ADMIN_PASSWORD);
  if (adminPassword === adminUsername) throw new Error('Password admin tidak boleh sama dengan username.');
  const groupName = z.string().trim().min(1).max(100).parse(process.env.SEED_GROUP_NAME);
  const studyProgram = z.string().trim().min(1).max(100).optional().parse(process.env.SEED_STUDY_PROGRAM || undefined);
  const mode = z.enum(['secure', 'bootstrap', 'bootstrap-suffix']).parse(process.env.SEED_AUTH_MODE || 'secure');
  if (mode !== 'secure' && (process.env.NODE_ENV === 'production' || process.env.VERCEL)) throw new Error('Bootstrap tidak boleh dipakai di production.');
  const source = resolve(process.env.SEED_MEMBERS_FILE || 'technofest-members.seed.json');
  const safe = (path: string) => !['public', 'app', 'components'].some(dir => path === resolve(dir) || path.startsWith(resolve(dir) + sep));
  if (!safe(source)) throw new Error('File anggota tidak boleh berada di direktori aplikasi atau public.');
  const members = z.array(z.object({ nim: nimSchema, name: z.string().trim().min(1).max(160) }).strict()).length(43).parse(JSON.parse(await readFile(source, 'utf8')));
  if (new Set(members.map(member => member.nim)).size !== members.length) throw new Error('NIM duplikat di seed.');
  if (members.some(member => member.nim === adminPassword)) throw new Error('Password admin tidak boleh sama dengan NIM.');
  const existing = await db.user.findMany({ where: { nim: { in: members.map(member => member.nim) } }, select: { nim: true } });
  const known = new Set(existing.map(member => member.nim));
  const provisioned = await Promise.all(members.filter(member => !known.has(member.nim)).map(async member => {
    const password = mode === 'bootstrap' ? member.nim : mode === 'bootstrap-suffix' ? `${member.nim}.1` : temporaryPin();
    return { member, password, passwordHash: await hash(password, 12) };
  }));
  const adminHash = adminPassword ? await hash(adminPassword, 12) : undefined;
  await db.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(37749026)`;
    const count = await tx.user.count({ where: { nim: { in: members.map(member => member.nim) } } });
    if (count !== known.size) throw new Error('Anggota berubah saat seed. Jalankan kembali.');
    const admin = adminHash
      ? await tx.user.upsert({ where: { adminUsername }, update: {}, create: { name: 'Administrator', adminUsername, passwordHash: adminHash, role: 'ADMIN', mustChangePassword: false } })
      : await tx.user.findUniqueOrThrow({ where: { adminUsername }, select: { id: true } });
    const group = await tx.group.upsert({ where: { name: groupName }, update: {}, create: { name: groupName } });
    const slug = 'si-paling-technofest-2026';
    const existingEvent = await tx.event.findUnique({ where: { slug } });
    if (existingEvent) {
      if (provisioned.length) throw new Error('Event sudah ada. Tambahkan anggota melalui admin.');
      return;
    }
    await tx.user.createMany({ data: provisioned.map(({ member, passwordHash }) => ({ ...member, passwordHash, studyProgram, mustChangePassword: mode !== 'bootstrap-suffix' })) });
    const users = await tx.user.findMany({ where: { nim: { in: members.map(member => member.nim) }, role: 'VOTER' }, select: { id: true, name: true, isActive: true } });
    if (users.length !== members.length) throw new Error('Seed hanya menerima akun peserta.');
    await tx.groupMembership.createMany({ data: users.map(user => ({ userId: user.id, groupId: group.id })), skipDuplicates: true });
    const event = await tx.event.create({ data: { slug, title: 'Si Paling Technofest 2026', description: technofestDescription, createdBy: admin.id, groups: { connect: { id: group.id } } } });
    const eventId = event.id;
    await tx.eventParticipant.createMany({ data: users.map(user => ({ eventId, userId: user.id, groupId: group.id, isEligible: user.isActive })) });
    const candidates = await tx.candidate.createManyAndReturn({ data: users.map(user => ({ eventId, userId: user.id, displayName: user.name, isActive: user.isActive })), select: { id: true } });
    for (const [sortOrder, [slug, name, icon, description]] of categories.entries()) {
      const pair = slug === 'couple-goals';
      const category = await tx.category.create({ data: { eventId, slug, name: `Si Paling ${name}`, icon, description, sortOrder, selectionType: pair ? 'PAIR' : 'MULTIPLE', minSelections: pair ? 2 : 1, maxSelections: pair ? 2 : candidates.length } });
      if (!['cantik', 'ganteng'].includes(slug)) await tx.categoryCandidate.createMany({ data: candidates.map(candidate => ({ eventId, categoryId: category.id, candidateId: candidate.id })) });
    }
    if (mode === 'secure' && provisioned.length) {
      const target = resolve(z.string().min(1).parse(process.env.SEED_CREDENTIALS_FILE));
      if (!safe(target) || target === source) throw new Error('Simpan kredensial di lokasi privat yang berbeda dari sumber.');
      await writeFile(target, JSON.stringify(provisioned.map(({ member, password }) => ({ nim: member.nim, password })), null, 2), { flag: 'wx', mode: 0o600 });
    }
  }, { timeout: 20000 });
  console.log('Seed selesai. Event tetap DRAFT jika baru dibuat. Atur kandidat Cantik dan Ganteng secara manual.');
}

main().catch(error => {
  console.error('Seed gagal:', error instanceof z.ZodError ? 'Periksa konfigurasi dan format file 43 peserta.' : error instanceof Error && error.name === 'Error' ? error.message : 'Periksa koneksi database dan konflik data.');
  process.exitCode = 1;
}).finally(() => db.$disconnect());
