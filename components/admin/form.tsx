'use client'

import { startTransition, useActionState, useState, type FormEvent, type ReactNode } from 'react'
import Link from 'next/link'
import type { ImportPreview } from '@/lib/admin-import'

export type ActionState = {
  message?: string; error?: string; href?: string; digest?: string; preview?: ImportPreview
  credentials?: { nim: string | null; password: string }[]
}

type Action = (state: ActionState, data: FormData) => Promise<ActionState>

export function AdminForm({ action, children, label = 'Simpan', confirm, importing = false }: {
  action: Action; children?: ReactNode; label?: string; confirm?: string; importing?: boolean
}) {
  const [state, dispatch, pending] = useActionState(action, {})
  const [dismissed, setDismissed] = useState<ActionState | null>(null)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (confirm && !window.confirm(confirm)) return
    const request = event.nativeEvent as SubmitEvent
    const data = new FormData(event.currentTarget, request.submitter)
    startTransition(() => dispatch(data))
  }
  return <form action={dispatch} onSubmit={submit} className="admin-form">
    <fieldset disabled={pending}>
      {children}
      <button className="button" type="submit" name="intent" value={importing ? 'preview' : undefined}>{pending ? 'Memproses…' : label}</button>
      {importing && state.preview && <section className="admin-preview" aria-label="Pratinjau impor">
        <strong>{state.preview.rows.length} anggota siap diimpor</strong>
        {state.preview.rows.length > 0 && <ul>{state.preview.rows.map(row => <li key={row.nim}>{row.nim} · {row.name}{row.studyProgram ? ` · ${row.studyProgram}` : ''}{row.cohort ? ` · ${row.cohort}` : ''}{!row.isActive ? ' · Nonaktif' : ''}</li>)}</ul>}
        {state.preview.errors.length > 0 && <ul className="admin-error">{state.preview.errors.map(error => <li key={error}>{error}</li>)}</ul>}
        {state.preview.rows.length > 0 && <button className="button" type="submit" name="intent" value="confirm">Konfirmasi impor</button>}
      </section>}
    </fieldset>
    {state.error && <p role="alert" className="admin-error">{state.error}</p>}
    {state.message && <p role="status">{state.message} {state.href && <Link href={state.href}>Buka pengaturan acara</Link>}</p>}
    {state.credentials?.length && dismissed !== state ? <section className="admin-credentials" aria-label="Kredensial sementara">
      <strong>Sandi sementara — ditampilkan sekali</strong>
      <p>Salin dan kirim secara pribadi. Anggota wajib mengganti sandi saat masuk.</p>
      <ul>{state.credentials.map(({ nim, password }) => <li key={nim ?? password}><span>{nim}</span> <code>{password}</code></li>)}</ul>
      <button type="button" className="button" onClick={() => setDismissed(state)}>Sembunyikan sandi</button>
    </section> : null}
  </form>
}
