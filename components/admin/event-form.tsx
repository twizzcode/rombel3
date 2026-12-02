import { Check, Checks, dateInput, EditForm, Field, zones, type loadEvent } from './ui'

type AwaitedEvent = Awaited<ReturnType<typeof loadEvent>>

export function EventForm({ event, groups }: { event?: AwaitedEvent; groups: { id: string; name: string }[] }) {
  const zone = event?.timezone ?? 'Asia/Jakarta'
  return <EditForm command="event" id={event?.id} label={event ? 'Simpan pengaturan' : 'Buat draf acara'}>
    <div className="admin-grid">
      <Field label="Judul acara"><input name="title" required maxLength={150} defaultValue={event?.title} /></Field>
      <Field label="Slug URL"><input name="slug" required maxLength={100} pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="pilihan-rombel-3" defaultValue={event?.slug} /></Field>
      <Field label="URL banner (opsional)"><input type="url" name="bannerUrl" maxLength={2048} defaultValue={event?.bannerUrl ?? ''} /></Field>
      <Field label="Zona waktu"><select name="timezone" defaultValue={zone}>{Object.entries(zones).map(([id, label]) => <option value={id} key={id}>{label}</option>)}{!(zone in zones) && <option value={zone}>{zone}</option>}</select></Field>
      <Field label="Waktu mulai (opsional)"><input type="datetime-local" name="startsAt" defaultValue={dateInput(event?.startsAt ?? null, zone)} /></Field>
      <Field label="Waktu selesai (wajib untuk membuka voting)"><input type="datetime-local" name="endsAt" defaultValue={dateInput(event?.endsAt ?? null, zone)} /></Field>
      <Field label="Hasil yang dipublikasikan"><select name="resultsVisibility" defaultValue={event?.resultsVisibility}><option value="WINNERS">Pemenang saja</option><option value="FULL">Peringkat lengkap</option></select></Field>
    </div>
    <Field label="Deskripsi"><textarea name="description" rows={3} maxLength={5000} defaultValue={event?.description} /></Field>
    <div className="admin-checks"><Check name="allowSelfVote" label="Boleh memilih diri sendiri" checked={event?.allowSelfVote} /><Check name="allowAbstain" label="Boleh abstain" checked={event?.allowAbstain} /></div>
    <Checks name="groupIds" title="Kelompok peserta" options={groups.map(group => ({ id: group.id, label: group.name }))} selected={event?.groups.map(group => group.id)} empty="Buat kelompok dan tambahkan anggota terlebih dahulu." />
  </EditForm>
}
