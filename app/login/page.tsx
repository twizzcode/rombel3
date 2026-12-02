import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Fingerprint } from 'lucide-react';
import { currentUser } from '@/lib/auth';
import { AuthForm } from '@/components/auth-form';
import { BackLink, Frame } from '@/components/votify';

export const metadata: Metadata = { title: 'Masuk' };

export default async function LoginPage() {
  const user = await currentUser();
  if (user) redirect(user.mustChangePassword ? '/change-password' : user.role === 'ADMIN' ? '/admin' : '/dashboard');
  return <Frame><div className="mx-auto w-full max-w-lg px-5 py-10 sm:py-16"><BackLink href="/">Beranda</BackLink><section className="panel p-6 sm:p-8"><span className="mb-6 grid size-13 place-items-center rounded-2xl bg-primary/10 text-accent"><Fingerprint size={28} aria-hidden /></span><p className="eyebrow mb-2">Akses akun</p><h1 className="v-title">Masuk ke Votify</h1><p className="mt-3 text-sm leading-relaxed text-muted-foreground">Gunakan akun yang diberikan panitia untuk mengakses voting rombelmu.</p><AuthForm /><p className="mt-5 border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">Lupa kata sandi? Hubungi panitia untuk mendapatkan bantuan.</p></section></div></Frame>;
}
