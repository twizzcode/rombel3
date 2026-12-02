'use client';

import Link from 'next/link';
import { Frame, Notice } from '@/components/votify';

export default function ErrorPage() {
  return <Frame><div className="wrap py-10"><h1 className="v-title mb-5">Terjadi kesalahan</h1><Notice title="Halaman tidak dapat dimuat"><p>Muat ulang untuk mencoba lagi.</p><div className="mt-4 flex flex-wrap gap-2"><button onClick={() => window.location.reload()} type="button" className="v-btn v-primary">Coba lagi</button><Link href="/" className="v-btn v-outline">Beranda</Link></div></Notice></div></Frame>;
}
