'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export function LiveRefresh() {
  const router = useRouter();
  useEffect(() => {
    // ponytail: poll only visible result pages; use push updates if traffic grows.
    const refresh = () => { if (!document.hidden) router.refresh(); };
    const timer = window.setInterval(refresh, 15000);
    document.addEventListener('visibilitychange', refresh);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, [router]);
  return <p className="text-sm text-muted-foreground">Hasil sementara. Diperbarui setiap 15 detik.</p>;
}
