import type { ReactNode } from 'react';
import { Logout } from '@/components/auth-form';
import { Frame } from '@/components/votify';

export default function EventLayout({ children }: { children: ReactNode }) {
  return <Frame action={<Logout />}><div className="wrap py-7 sm:py-10">{children}</div></Frame>;
}
