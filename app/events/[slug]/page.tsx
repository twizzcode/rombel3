import { redirect } from 'next/navigation';
import type { EventParams } from './event';

export default async function EventPage({ params }: EventParams) {
  redirect(`/events/${encodeURIComponent((await params).slug)}/vote`);
}
