'use client';

import { ArrowRight, Eye, EyeOff, LoaderCircle, LogOut } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm, type UseFormRegisterReturn } from 'react-hook-form';
import { toast } from 'sonner';
import { send, message } from './api';
import { Button } from './ui/button';
import { Input } from './ui/input';

type Fields = { username: string; password: string; currentPassword: string; newPassword: string; confirmPassword: string };
type Session = { role: 'VOTER' | 'ADMIN'; mustChangePassword?: boolean };

function Password({ field, label, autoComplete, minLength }: { field: UseFormRegisterReturn; label: string; autoComplete: string; minLength?: number }) {
  const [visible, setVisible] = useState(false);
  return <div className="grid gap-2"><label htmlFor={field.name} className="text-sm font-semibold">{label}</label><div className="relative"><Input id={field.name} {...field} className="pr-12" required type={visible ? 'text' : 'password'} autoComplete={autoComplete} minLength={minLength} maxLength={72} /><button className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-xl text-muted-foreground hover:text-foreground" type="button" aria-label={`Tampilkan ${label.toLowerCase()}`} aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}</button></div></div>;
}

export function AuthForm({ change = false }: { change?: boolean }) {
  const router = useRouter();
  const { register, handleSubmit, setError, formState: { errors, isSubmitting, isSubmitSuccessful } } = useForm<Fields>();
  const pending = isSubmitting || isSubmitSuccessful;
  const submit = handleSubmit(async ({ username, password, currentPassword, newPassword, confirmPassword }) => {
    if (change && newPassword !== confirmPassword) {
      setError('root.form', { message: 'Konfirmasi kata sandi tidak cocok.' });
      return;
    }
    if (change && new TextEncoder().encode(newPassword).length > 72) {
      setError('root.form', { message: 'Kata sandi baru tidak boleh melebihi 72 byte.' });
      return;
    }
    try {
      const session = change
        ? await send<Session>('/api/auth/change-password', { currentPassword, newPassword })
        : await send<Session>('/api/auth/login', { username: username.trim(), password });
      toast.success(change ? 'Kata sandi diperbarui.' : 'Berhasil masuk.');
      router.replace(session.mustChangePassword ? '/change-password' : session.role === 'ADMIN' ? '/admin' : '/dashboard');
      router.refresh();
    } catch (cause) {
      setError('root.form', { message: message(cause) });
    }
  });
  return <form className="mt-7 grid gap-4" onSubmit={submit}>
    {change ? <><Password field={register('currentPassword')} label="Kata sandi saat ini" autoComplete="current-password" /><Password field={register('newPassword')} label="Kata sandi baru" autoComplete="new-password" minLength={12} /><p className="-mt-2 text-xs text-muted-foreground">Gunakan minimal 12 karakter.</p><Password field={register('confirmPassword')} label="Konfirmasi kata sandi baru" autoComplete="new-password" /></> : <><label className="grid gap-2 text-sm font-semibold">NIM atau nama pengguna<Input {...register('username')} placeholder="Masukkan NIM atau nama pengguna" autoComplete="username" required maxLength={64} /></label><Password field={register('password')} label="Kata sandi" autoComplete="current-password" /></>}
    {errors.root?.form && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{errors.root.form.message}</p>}
    <Button disabled={pending} className="mt-1" type="submit">{pending ? (change ? 'Menyimpan…' : 'Memproses…') : (change ? 'Simpan kata sandi' : 'Masuk')} {pending ? <LoaderCircle size={17} className="motion-safe:animate-spin" aria-hidden /> : <ArrowRight size={17} aria-hidden />}</Button>
  </form>;
}

export function Logout() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  return <Button type="button" variant="outline" disabled={pending} onClick={async () => {
    setPending(true);
    try {
      await send('/api/auth/logout');
      router.replace('/login');
      router.refresh();
    } catch (cause) {
      toast.error(message(cause));
      setPending(false);
    }
  }}><LogOut size={16} aria-hidden />{pending ? 'Keluar…' : 'Keluar'}</Button>;
}
