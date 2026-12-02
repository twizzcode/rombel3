import { ActionLink, Frame, Notice } from '@/components/votify';

export default function NotFound() {
  return <Frame><div className="wrap py-10"><p className="eyebrow mb-3">404 / Votify</p><h1 className="v-title mb-5">Halaman tidak ditemukan</h1><Notice title="Tautan tidak tersedia"><p>Halaman mungkin sudah dipindah atau tidak bisa diakses dari akunmu.</p><div className="mt-4"><ActionLink href="/">Kembali ke beranda</ActionLink></div></Notice></div></Frame>;
}
