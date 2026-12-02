export default function Loading() {
  return <div className="wrap py-10" role="status"><p className="eyebrow mb-4">Memuat Votify…</p><div className="panel grid gap-4 p-6 motion-safe:animate-pulse" aria-hidden><div className="h-7 w-40 rounded-lg bg-muted" /><div className="h-4 w-3/4 rounded bg-muted" /><div className="h-4 w-1/2 rounded bg-muted" /></div></div>;
}
