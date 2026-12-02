import { z } from 'zod';
import { changePassword, login, logout, rateLimit, requireUser } from '@/lib/auth';
import { AppError, body, errorResponse, json, sameOrigin } from '@/lib/http';
import { getResults } from '@/lib/results';
import { uuid } from '@/lib/rules';
import { getBallot, getVoterEvent, listCandidates, listVoterEvents, saveAnswer, submitBallot } from '@/lib/voting';

type Context = { params: Promise<{ path: string[] }> };
const missing = () => new AppError(404, 'Endpoint tidak ditemukan.');

async function handle(request: Request, context: Context) {
  try {
    const path = (await context.params).path;
    const route = path.join('/');
    const method = request.method;
    if (method !== 'GET') sameOrigin(request);
    if (route === 'auth/login' && method === 'POST') return json(await login(await body(request), request));
    if (route === 'auth/logout' && method === 'POST') { await logout(); return json({ ok: true }); }
    if (route === 'auth/change-password' && method === 'POST') return json(await changePassword(await body(request)));
    if (route === 'auth/me' && method === 'GET') return json(await requireUser(undefined, true));
    const [area, id, action, part, categoryId] = path;
    if (area === 'categories' && path.length === 3 && action === 'candidates' && method === 'GET') {
      const user = await requireUser('VOTER');
      const { db } = await import('@/lib/db');
      const category = await db.category.findUnique({ where: { id: uuid.parse(id) }, select: { eventId: true } });
      if (!category) throw missing();
      return json(await listCandidates(category.eventId, id, user.id));
    }
    if (area !== 'events') throw missing();
    const user = await requireUser('VOTER');
    if (path.length === 1 && method === 'GET') return json(await listVoterEvents(user.id));
    const event = await getVoterEvent(user.id, id, true);
    if (path.length === 2 && method === 'GET') return json(event);
    if (path.length === 3 && method === 'GET') {
      if (action === 'categories') return json(event.categories);
      if (action === 'ballot') return json(await getBallot(event.id, user.id));
      if (action === 'results') return json(await getResults(event.id, { role: 'VOTER', id: user.id }));
    }
    if (path.length === 4 && action === 'participation' && part === 'me' && method === 'GET') {
      const ballot = await getBallot(event.id, user.id);
      return json({ status: ballot?.status === 'SUBMITTED' ? 'SUBMITTED' : ballot ? 'IN_PROGRESS' : 'NOT_STARTED', completed: ballot?.answers.length ?? 0, total: event.categories.length });
    }
    if (action === 'ballot' && part === 'answers' && path.length === 5 && method === 'PUT') return json(await saveAnswer(event.id, categoryId, user.id, await body(request)));
    if (action === 'ballot' && part === 'submit' && path.length === 4 && method === 'POST') {
      await rateLimit(`submit:${user.id}`, 20, 60);
      const payload = z.object({ reviewedAt: z.union([z.iso.datetime(), z.literal('')]) }).strict().parse(await body(request));
      return json(await submitBallot(event.id, user.id, payload.reviewedAt));
    }
    throw missing();
  } catch (error) { return errorResponse(error); }
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;