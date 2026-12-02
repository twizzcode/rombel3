import 'dotenv/config';
import { hash } from 'bcryptjs';
import { db } from '../lib/db';
import { loginName, strongPassword } from '../lib/credentials';

async function main() {
  const adminUsername = loginName.parse(process.env.ADMIN_USERNAME);
  const password = strongPassword.parse(process.env.ADMIN_PASSWORD);
  if (password === adminUsername) throw new Error('Password admin tidak boleh sama dengan username.');
  const result = await db.user.createMany({ data: [{ name: 'Administrator', adminUsername, passwordHash: await hash(password, 12), role: 'ADMIN', mustChangePassword: true }], skipDuplicates: true });
  console.log(result.count ? 'Akun admin dibuat. Ganti kata sandi saat login pertama.' : 'Akun admin sudah ada. Kredensial tidak diubah.');
}

main().catch(() => {
  console.error('Gagal membuat admin. Periksa ADMIN_USERNAME, ADMIN_PASSWORD, dan koneksi database.');
  process.exitCode = 1;
}).finally(() => db.$disconnect());
