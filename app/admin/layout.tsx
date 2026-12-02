import type { ReactNode } from 'react'
import Link from 'next/link'
import { requirePage } from '@/lib/auth'
import { Logout } from '@/components/auth-form'
import './admin.css'

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requirePage('ADMIN')
  return <main className="admin-shell">
    <header className="admin-header"><Link href="/admin" className="admin-brand">Votify · Admin</Link><div className="admin-actions"><span className="muted">{user.name}</span><Logout /></div></header>
    <nav aria-label="Administrasi" className="admin-nav">
      <Link href="/admin">Dasbor</Link><Link href="/admin/events">Acara</Link><Link href="/admin/members">Anggota</Link><Link href="/admin/groups">Kelompok</Link><Link href="/admin/audit">Log audit</Link>
    </nav>
    {children}
  </main>
}
