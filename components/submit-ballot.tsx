'use client';

import { LockKeyhole, Send } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { message, send } from './api';
import { Button } from './ui/button';

export function SubmitBallot({ endpoint, successHref, reviewedAt, disabled }: { endpoint: string; successHref: string; reviewedAt: string; disabled: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const alert = useRef<HTMLParagraphElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { if (error) alert.current?.focus(); }, [error]);

  async function submit() {
    if (pending || disabled) return;
    setPending(true);
    setError('');
    try {
      await send(endpoint, { reviewedAt });
      dialog.current?.close();
      toast.success('Suara berhasil dikirim.');
      window.location.replace(successHref);
    } catch (cause) {
      setError(message(cause));
      setPending(false);
    }
  }

  return <>
    <Button ref={trigger} type="button" disabled={disabled || pending} onClick={() => { setError(''); dialog.current?.showModal(); }}><Send size={17} aria-hidden /> Kirim suara</Button>
    <dialog ref={dialog} className="panel fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md p-6 text-foreground backdrop:bg-black/75" aria-labelledby="confirm-title" aria-describedby="confirm-warning" onCancel={event => { if (pending) event.preventDefault(); }} onClose={() => trigger.current?.focus()}>
      <span className="mb-4 grid size-11 place-items-center rounded-xl bg-primary/10 text-accent"><LockKeyhole size={22} aria-hidden /></span><h2 id="confirm-title" className="text-2xl font-black tracking-tight">Kirim suara sekarang?</h2><p id="confirm-warning" className="mt-3 text-sm leading-relaxed text-muted-foreground">Pastikan seluruh pilihan sudah sesuai. Setelah dikirim, suara tidak dapat diubah kembali.</p>
      {error && <p ref={alert} tabIndex={-1} role="alert" className="mt-4 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      <div className="mt-5 flex flex-wrap justify-end gap-2"><Button autoFocus type="button" variant="outline" disabled={pending} onClick={() => { dialog.current?.close(); if (error) window.location.reload(); }}>Kembali</Button><Button type="button" disabled={pending} onClick={submit}>{pending ? 'Mengirim…' : 'Ya, kirim suara'}</Button></div>
    </dialog>
  </>;
}
