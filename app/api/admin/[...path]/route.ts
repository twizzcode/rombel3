import { z } from 'zod';
import { AdminError, importMembers, previewMembers, resetMemberPassword, saveCategory, saveCandidate, saveEvent, saveGroup, saveMember, transitionEvent } from '@/lib/admin';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { AppError, body, errorResponse, json, sameOrigin } from '@/lib/http';
import { getResults, exportResults } from '@/lib/results';
import { uuid } from '@/lib/rules';

const memberSelect = { id: true, nim: true, name: true, studyProgram: true, cohort: true, isActive: true, memberships: { select: { group: { select: { id: true, name: true } } } } } as const;
const missing = () => new AppError(404, 'Endpoint tidak ditemukan.');
const statusCommands = { schedule: 'SCHEDULED', open: 'OPEN', close: 'CLOSED', publish: 'PUBLISHED', archive: 'ARCHIVED' } as const;

async function handle(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  try {
    const method = request.method;
    if (method !== 'GET') sameOrigin(request);
    const actor = await requireUser('ADMIN');
    const path = (await params).path;
    const [resource, id, action, childId] = path;
    if (resource === 'dashboard' && path.length === 1 && method === 'GET') {
      const [totalEvents, openEvents, totalMembers, totalParticipants, totalBallots, totalCategories] = await db.$transaction([
        db.event.count(), db.event.count({ where: { status: 'OPEN', OR: [{ startsAt: null }, { startsAt: { lte: new Date() } }], endsAt: { gt: new Date() } } }), db.user.count({ where: { role: 'VOTER' } }), db.eventParticipant.count({ where: { isEligible: true } }), db.ballot.count({ where: { status: 'SUBMITTED' } }), db.category.count(),
      ]);
      return json({ totalEvents, openEvents, totalMembers, totalParticipants, totalBallots, totalCategories, participationRate: totalParticipants ? totalBallots / totalParticipants * 100 : 0 });
    }
    if (resource === 'members') {
      if (path.length === 1 && method === 'GET') {
        const q = z.string().trim().max(120).parse(new URL(request.url).searchParams.get('q') ?? '');
        return json(await db.user.findMany({ where: { role: 'VOTER', ...(q && { OR: [{ nim: { contains: q } }, { name: { contains: q, mode: 'insensitive' } }] }) }, select: memberSelect, orderBy: { name: 'asc' }, take: 250 }));
      }
      if (path.length === 1 && method === 'POST') return json(await saveMember(actor.id, await body(request)), 201);
      if (id === 'import' && path.length === 2 && method === 'POST') {
        const input = z.object({ raw: z.string().max(128000), format: z.enum(['csv', 'json']), expectedNims: z.array(z.string().max(32)).max(100).optional() }).strict().parse(await body(request, 256000));
        return json(input.expectedNims ? await importMembers(actor.id, input.raw, input.format, input.expectedNims) : await previewMembers(input.raw, input.format));
      }
      if (path.length === 2 && method === 'PATCH') return json(await saveMember(actor.id, await body(request), uuid.parse(id)));
      if (path.length === 3 && action === 'reset' && method === 'POST') return json(await resetMemberPassword(actor.id, uuid.parse(id)));
    }
    if (resource === 'groups') {
      if (path.length === 1 && method === 'GET') return json(await db.group.findMany({ orderBy: { name: 'asc' }, include: { _count: { select: { memberships: true } } } }));
      if (path.length === 1 && method === 'POST') return json(await saveGroup(actor.id, await body(request)), 201);
      if (path.length === 2 && method === 'PATCH') return json(await saveGroup(actor.id, await body(request), uuid.parse(id)));
    }
    if (resource === 'events') {
      if (path.length === 1 && method === 'GET') return json(await db.event.findMany({ orderBy: { createdAt: 'desc' }, include: { _count: { select: { categories: true, participants: true } } } }));
      if (path.length === 1 && method === 'POST') return json(await saveEvent(actor.id, await body(request, 100000)), 201);
      const eventId = uuid.parse(id);
      if (path.length === 2 && method === 'PATCH') return json(await saveEvent(actor.id, await body(request, 100000), eventId));
      if (path.length === 3 && method === 'POST' && Object.hasOwn(statusCommands, action)) return json(await transitionEvent(actor.id, eventId, statusCommands[action as keyof typeof statusCommands]));
      if (path.length === 3 && action === 'results' && method === 'GET') return json(await getResults(eventId, { role: 'ADMIN' }));
      if (path.length === 3 && action === 'export' && method === 'GET') {
        return new Response(await exportResults(eventId), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="votify-${eventId}.csv"`, 'Cache-Control': 'no-store' } });
      }
      if (action === 'categories' || action === 'candidates') {
        const save = action === 'categories' ? saveCategory : saveCandidate;
        if (path.length === 3 && method === 'POST') return json(await save(actor.id, eventId, await body(request, 100000)), 201);
        if (path.length === 4 && method === 'PATCH') return json(await save(actor.id, eventId, await body(request, 100000), uuid.parse(childId)));
      }
    }
    throw missing();
  } catch (error) {
    return errorResponse(error instanceof AdminError ? new AppError(400, error.message) : error);
  }
}

export const maxDuration = 60;
export const GET = handle;
export const POST = handle;
export const PATCH = handle;