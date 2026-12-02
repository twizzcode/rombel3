import Link from 'next/link'
import { getResults } from '@/lib/results'
import { isOpen } from '@/lib/voting'
import { ResultChart } from '@/components/result-chart'
import { LiveRefresh } from '@/components/live-refresh'
import { EditForm, Field, first, loadEvent, Stat } from '@/components/admin/ui'

const statuses = { TIE: 'Seri', WINNER: 'Pemenang', NO_VOTES: 'Tidak ada suara' }
const percent = (value: number) => `${value.toLocaleString('id-ID', { maximumFractionDigits: 2 })}%`

export default async function ResultsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const event = await loadEvent((await params).id)
  if (!['OPEN', 'CLOSED', 'PUBLISHED', 'ARCHIVED'].includes(event.status)) return <div className="admin-stack"><h2>Hasil</h2><p className="card">Rekap tersedia setelah voting dibuka.</p></div>
  const result = await getResults(event.id, { role: 'ADMIN' })
  const url = `/admin/events/${event.id}/results`
  const requestedCategory = first((await searchParams).category)
  const filter = result.categories.find(category => category.id === requestedCategory)
  const categories = filter ? [filter] : result.categories
  const live = isOpen(event)
  return <div className="admin-stack"><div className="admin-header"><h2>Hasil agregat</h2><a className="button" href={`/api/admin/events/${event.id}/export`}>Unduh CSV</a></div>
    {live && <LiveRefresh />}
    <section className="admin-grid" aria-label="Ringkasan hasil"><Stat label="Peserta berhak memilih" value={result.totalParticipants} /><Stat label="Suara terkirim" value={result.totalBallots} /><Stat label="Partisipasi" value={percent(result.participationRate)} /></section>
    {event.status === 'CLOSED' && <section className="card admin-stack"><p>Peserta yang sudah mengirim suara bisa melihat rekap. Publikasikan agar semua peserta event bisa melihatnya. Pengaturan publik: {event.resultsVisibility === 'FULL' ? 'peringkat lengkap' : 'pemenang saja'}.</p><EditForm command="transition" id={event.id} label="Publikasikan hasil" confirm="Publikasikan hasil untuk peserta?"><input type="hidden" name="status" value="PUBLISHED" /></EditForm></section>}
    {result.categories.length > 0 ? <form className="card admin-stack" action={url}><Field label="Filter kategori"><select name="category" defaultValue={filter?.id ?? ''}><option value="">Semua kategori</option>{result.categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></Field><div className="admin-actions"><button className="button">Terapkan filter</button><Link href={url}>Bersihkan</Link></div></form> : <p className="muted">Belum ada kategori.</p>}
    {categories.map(category => <article className="card admin-stack" key={category.id}><h3>{category.icon} {category.name} <span className="admin-tag">{live && category.status === 'WINNER' ? 'Unggul sementara' : statuses[category.status]}</span></h3><p className="muted">{category.validAnswers} jawaban valid · {category.abstentions} abstain</p>
      <ResultChart rows={category.ranking} />
      {category.ranking.length > 0 && <div className="admin-table"><table><thead><tr><th scope="col">Peringkat</th><th scope="col">Kandidat</th><th scope="col">Suara</th><th scope="col">Persentase</th></tr></thead><tbody>{category.ranking.map((row, index) => <tr key={index}><td>{row.rank}</td><td>{row.names.join(' / ')}</td><td>{row.votes}</td><td><div className="admin-bar"><progress className="progress-track" max={100} value={row.percentage} aria-label={`Persentase suara ${row.names.join(' / ')}`} /><span>{percent(row.percentage)}</span></div></td></tr>)}</tbody></table></div>}
    </article>)}
  </div>
}
