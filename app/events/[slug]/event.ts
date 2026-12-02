import { cache } from 'react';
import { notFound, redirect } from 'next/navigation';
import { requirePage } from '@/lib/auth';
import { AppError } from '@/lib/http';
import { getBallot, getVoterEvent, isOpen } from '@/lib/voting';

export const eventContext = cache(async (slug: string) => {
  const user = await requirePage('VOTER');
  const event = await getVoterEvent(user.id, slug).catch((error: unknown) => {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  });
  const base = `/events/${encodeURIComponent(event.slug)}`;
  return { user, event, base };
});

export async function ballotContext(slug: string) {
  const context = await eventContext(slug);
  const ballot = await getBallot(context.event.id, context.user.id);
  return { ...context, ballot };
}

export async function openBallotContext(slug: string) {
  const context = await ballotContext(slug);
  if (context.ballot?.status === 'SUBMITTED') redirect(`${context.base}/success`);
  if (!isOpen(context.event)) redirect(`${context.base}/vote`);
  return context;
}

export type EventParams = { params: Promise<{ slug: string }> };
export const categoryPath = (base: string, slug: string) => `${base}/vote/${encodeURIComponent(slug)}`;
