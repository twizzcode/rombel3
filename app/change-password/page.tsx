import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { KeyRound } from 'lucide-react';
import { currentUser } from '@/lib/auth';
import { AuthForm, Logout } from '@/components/auth-form';
import { BackLink, Frame } from '@/components/votify';

export const metadata: Metadata = { title: 'Ubah kata sandi' };

export default async function ChangePasswordPage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  return <Frame action={<Logout />}><div className="mx-auto w-full max-w-lg px-5 py-10 sm:py-16">{!user.mustChangePassword && <BackLink href={user.role === 'ADMIN' ? '/admin' : '/dashboard'}>Dashboard</BackLink>}<section className="panel p-6 sm:p-8"><span className="mb-6 grid size-13 place-items-center rounded-2xl bg-primary/10 text-accent"><KeyRound size={26} aria-hidden /></span><p className="eyebrow mb-2">Keamanan akun</p><h1 className="v-title">Ubah kata sandi</h1><p className="mt-3 text-sm leading-relaxed text-muted-foreground">{user.mustChangePassword ? 'Ganti kata sandi awal sebelum melanjutkan ke dashboard.' : 'Gunakan kata sandi baru yang tidak dipakai di layanan lain.'}</p><AuthForm change /></section></div></Frame>;
}
