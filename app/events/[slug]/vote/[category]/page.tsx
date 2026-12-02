import { notFound } from 'next/navigation';
import { listCandidates } from '@/lib/voting';
import { CandidateForm } from '@/components/candidate-form';
import { Countdown } from '@/components/countdown';
import { BackLink } from '@/components/votify';
import { VoteProgress } from '@/components/vote-progress';
import { categoryPath, openBallotContext } from '../../event';

export default async function CategoryPage({ params, searchParams }: { params: Promise<{ slug: string; category: string }>; searchParams: Promise<{ from?: string | string[] }> }) {
  const { slug, category: categorySlug } = await params;
  const fromReview = (await searchParams).from === 'review';
  const { event, base, ballot, user } = await openBallotContext(slug);
  const index = event.categories.findIndex(category => category.slug === categorySlug || category.id === categorySlug);
  const category = event.categories[index];
  if (!category) notFound();
  const candidates = await listCandidates(event.id, category.id, user.id);
  const answer = ballot?.answers.find(item => item.categoryId === category.id);
  const eligible = new Set(candidates.map(candidate => candidate.id));
  const initial = answer?.selections.map(selection => selection.eligibility.candidate.id).filter(id => eligible.has(id)) ?? [];
  const single = category.selectionType === 'SINGLE';
  const min = single ? 1 : category.selectionType === 'PAIR' ? 2 : Math.max(1, category.minSelections);
  const max = category.selectionType === 'MULTIPLE' ? category.maxSelections : min;
  const next = event.categories[index + 1];
  return <div className="mx-auto max-w-3xl"><BackLink href={fromReview ? `${base}/review` : `${base}/vote`}>{fromReview ? 'Tinjau pilihan' : 'Daftar kategori'}</BackLink>
    <div className="panel p-5 sm:p-7"><p className="eyebrow mb-3">{event.title} / {String(index + 1).padStart(2, '0')}</p><h1 className="v-title break-words">{category.icon && <span className="mr-2 text-accent" aria-hidden>{category.icon}</span>}{category.name}</h1><p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{category.description}</p><div className="mt-4 flex flex-wrap gap-2"><span className="rounded-lg border border-border bg-muted px-3 py-2 text-xs font-semibold">{min === max ? `Pilih ${min} kandidat` : `Pilih ${min}–${max} kandidat`} · {category.isRequired ? 'Wajib' : 'Opsional'}</span>{event.endsAt && <Countdown deadline={event.endsAt.toISOString()} label="Voting tutup dalam" />}</div><div className="mt-5"><VoteProgress completed={ballot?.answers.length ?? 0} total={event.categories.length} /></div></div>
    <CandidateForm key={category.id} candidates={candidates} initial={initial} initialAbstained={!!answer?.isAbstained && event.allowAbstain} allowAbstain={event.allowAbstain} single={single} min={min} max={max} required={category.isRequired} endpoint={`/api/events/${event.id}/ballot/answers/${category.id}`} next={next && !fromReview ? categoryPath(base, next.slug) : `${base}/review`} />
  </div>;
}
