import { db } from '@/lib/db'
import { transitions } from '@/lib/admin-rules'
import { EventForm } from '@/components/admin/event-form'
import { editable, EditForm, Field, loadEvent, showDate, statusLabels } from '@/components/admin/ui'

const labels = { DRAFT: 'Kembalikan ke draf', SCHEDULED: 'Jadwalkan', OPEN: 'Buka voting', CLOSED: 'Tutup voting', PUBLISHED: 'Publikasikan hasil', ARCHIVED: 'Arsipkan' }
const confirmations: Partial<Record<keyof typeof labels, string>> = {
  OPEN: 'Buka voting dan kunci konfigurasi serta daftar peserta? Acara tidak bisa kembali ke draf.',
  CLOSED: 'Tutup voting sekarang? Pemilih tidak dapat mengirim suara lagi.',
  PUBLISHED: 'Publikasikan hasil untuk peserta?',
  ARCHIVED: 'Arsipkan acara? Tindakan ini tidak dapat dibatalkan.',
}

export default async function EventSettings({ params }: { params: Promise<{ id: string }> }) {
  const event = await loadEvent((await params).id)
  const groups = editable(event.status) ? await db.group.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } }) : []
  return <div className="admin-stack">
    <section className="card admin-stack"><h2>Siklus acara</h2><p>Mulai: {showDate(event.startsAt, event.timezone)} · Selesai: {showDate(event.endsAt, event.timezone)}</p>
      {editable(event.status) && <p>Voting dibuka secara manual. Atur waktu selesai di masa mendatang; suara hanya diterima dalam rentang jadwal.</p>}
      {event.status === 'SCHEDULED' && <p>Peserta dapat melihat jadwal ini.</p> }
      <div className="admin-actions">{transitions[event.status].map(status => <EditForm key={status} command="transition" id={event.id} label={labels[status]} confirm={confirmations[status]}><input type="hidden" name="status" value={status} /></EditForm>)}<EditForm command="duplicate" id={event.id} label="Duplikat sebagai draf" /></div>
    </section>
    <section className="card admin-stack"><h2>Pengaturan acara</h2>{editable(event.status) ? <EventForm event={event} groups={groups} /> : <>
      <p className="muted">Konfigurasi terkunci. Status: {statusLabels[event.status]}.</p>
      <dl className="admin-grid"><div><dt>Slug</dt><dd>{event.slug}</dd></div><div><dt>Kelompok</dt><dd>{event.groups.map(group => group.name).join(', ') || '—'}</dd></div><div><dt>Memilih diri sendiri</dt><dd>{event.allowSelfVote ? 'Boleh' : 'Tidak boleh'}</dd></div><div><dt>Abstain</dt><dd>{event.allowAbstain ? 'Boleh' : 'Tidak boleh'}</dd></div><div><dt>Hasil publik</dt><dd>{event.resultsVisibility === 'FULL' ? 'Peringkat lengkap' : 'Pemenang saja'}</dd></div></dl>
      {event.description && <p>{event.description}</p>}
    </>}</section>
    {!editable(event.status) && <section className="card admin-stack"><h2>Catatan keputusan</h2><p>Catat pengunduran diri kandidat, penyelesaian keberatan, atau keputusan terkait hasil seri. Catatan masuk log audit tanpa mengubah suara. Jangan sertakan pilihan peserta atau kredensial.</p><EditForm command="decision" id={event.id} label="Catat keputusan"><Field label="Rincian"><textarea name="note" required minLength={10} maxLength={2000} rows={3} /></Field></EditForm></section>}
  </div>
}
