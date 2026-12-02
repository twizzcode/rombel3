import type { ReactNode } from 'react'
import { EventNav, Heading, loadEvent, statusLabels } from '@/components/admin/ui'

export default async function EventLayout({ children, params }: { children: ReactNode; params: Promise<{ id: string }> }) {
  const event = await loadEvent((await params).id)
  return <><Heading title={event.title}><span className="admin-tag">{statusLabels[event.status]}</span></Heading><EventNav id={event.id} />{children}</>
}
