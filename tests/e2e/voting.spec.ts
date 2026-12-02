import { expect, test } from '@playwright/test';
import { hash } from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { db } from '../../lib/db';

const optIn = process.env.VOTIFY_TEST_DB === '1';
const adminPassword = 'E2e-only-administrator-42';
const voterPassword = 'E2e-only-voter-password-42';
const token = randomUUID();
const adminUsername = `e2e-${token}`;
const nim = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
const slug = `votify-e2e-${token}`;
let eventId: string, categoryId: string, adminId: string;
const users: string[] = [];

async function credentials(page: import('@playwright/test').Page, username: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('NIM atau nama pengguna').fill(username);
  await page.getByLabel('Kata sandi', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
}

test.describe('Alur Votify', () => {
  test.skip(!optIn, 'Atur VOTIFY_TEST_DB=1 dengan PostgreSQL khusus tes.');
  test.beforeAll(async () => {
    const admin = await db.user.create({ data: { adminUsername, role: 'ADMIN', name: 'Admin E2E', passwordHash: await hash(adminPassword, 12), mustChangePassword: false } });
    adminId = admin.id;
    users.push(admin.id);
    const voter = await db.user.create({ data: { nim, name: 'Pemilih E2E', passwordHash: await hash(voterPassword, 12), mustChangePassword: false } });
    users.push(voter.id);
    const event = await db.event.create({ data: { slug, title: 'Festival Uji Votify', description: 'Acara otomatis untuk pengujian.', status: 'OPEN', endsAt: new Date(Date.now() + 900000), createdBy: admin.id } });
    eventId = event.id;
    await db.eventParticipant.create({ data: { eventId, userId: voter.id } });
    const category = await db.category.create({ data: { eventId, slug: 'duo', name: 'Duo Uji', icon: '🎯', description: 'Pilih pasangan.', minSelections: 2, maxSelections: 2, selectionType: 'PAIR', sortOrder: 0 } });
    categoryId = category.id;
    for (const [i, name] of ['Kandidat Alfa', 'Kandidat Beta'].entries()) {
      const user = await db.user.create({ data: { nim: `${nim}${i}`, name, passwordHash: 'disabled-for-test', isActive: false } });
      users.push(user.id);
      const candidate = await db.candidate.create({ data: { eventId, userId: user.id, displayName: name } });
      await db.categoryCandidate.create({ data: { eventId, categoryId, candidateId: candidate.id } });
    }
  });
  test.afterAll(async () => {
    if (eventId) await db.$transaction([
      db.voteSelection.deleteMany({ where: { eventId } }), db.ballotAnswer.deleteMany({ where: { eventId } }), db.ballot.deleteMany({ where: { eventId } }),
      db.category.deleteMany({ where: { eventId } }), db.candidate.deleteMany({ where: { eventId } }), db.eventParticipant.deleteMany({ where: { eventId } }), db.event.delete({ where: { id: eventId } }),
    ]);
    if (adminId) await db.auditLog.deleteMany({ where: { actorId: adminId } });
    if (users.length) await db.user.deleteMany({ where: { id: { in: users } } });
    await db.$disconnect();
  });

  test('login, draf persisten, final, dan publikasi hasil', async ({ page, context, baseURL }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Your Class.');
    await credentials(page, '999999999999', 'wrong-password');
    await expect(page.getByRole('alert').filter({ hasText: 'tidak valid' })).toBeVisible();
    await credentials(page, nim, 'wrong-password');
    await expect(page.getByRole('alert').filter({ hasText: 'tidak valid' })).toBeVisible();
    await credentials(page, nim, voterPassword);
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('heading', { name: /Pemilih E2E/ })).toBeVisible();
    const origin = { origin: baseURL! };
    expect((await page.request.get('/api/admin/dashboard')).status()).toBe(403);
    expect((await page.request.get(`/api/events/${randomUUID()}`)).status()).toBe(404);
    expect((await page.request.get(`/api/events/${eventId}/results`)).status()).toBe(404);
    const candidates = await (await page.request.get(`/api/categories/${categoryId}/candidates`)).json();
    expect(Object.keys(candidates[0]).sort()).toEqual(['displayName', 'id']);
    await page.goto(`/events/${slug}/vote/duo`);
    await page.getByRole('searchbox', { name: 'Cari kandidat' }).fill('Beta');
    await expect(page.getByRole('checkbox', { name: 'Kandidat Alfa' })).toHaveCount(0);
    await page.getByRole('checkbox', { name: 'Kandidat Beta' }).check();
    await page.getByRole('searchbox', { name: 'Cari kandidat' }).clear();
    await page.getByRole('checkbox', { name: 'Kandidat Alfa' }).check();
    await page.getByRole('button', { name: /Simpan & lanjut/ }).click();
    await expect(page).toHaveURL(/\/review$/);
    await page.reload();
    await expect(page.getByText('Kandidat Alfa, Kandidat Beta')).toBeVisible();
    await page.getByRole('button', { name: 'Kirim suara', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Ya, kirim suara' }).click();
    await expect(page).toHaveURL(/\/success$/);
    await page.goto('/dashboard');
    await page.getByRole('link', { name: 'Lihat bukti suara' }).click();
    await expect(page.getByRole('heading', { name: 'Pilihanmu per kategori' })).toBeVisible();
    await expect(page.getByText('Kandidat Alfa & Kandidat Beta', { exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Lihat live count' }).click();
    await expect(page.getByText('Unggul sementara')).toBeVisible();
    const replay = await page.request.post(`/api/events/${eventId}/ballot/submit`, { headers: origin, data: { reviewedAt: '' } });
    expect(replay.status()).toBe(200);
    expect((await page.request.put(`/api/events/${eventId}/ballot/answers/${categoryId}`, { headers: origin, data: { candidateIds: candidates.map((c: { id: string }) => c.id), isAbstained: false } })).status()).toBe(409);
    expect((await page.request.post('/api/auth/logout', { headers: { origin: 'https://example.invalid' } })).status()).toBe(403);
    const admin = await context.browser()!.newContext({ baseURL });
    const adminPage = await admin.newPage();
    await credentials(adminPage, adminUsername, adminPassword);
    await expect(adminPage).toHaveURL(/\/admin$/);
    const live = await adminPage.request.get(`/api/admin/events/${eventId}/results`);
    expect(live.status()).toBe(200);
    expect(await live.json()).toMatchObject({ totalBallots: 1, categories: [{ name: 'Duo Uji', ranking: [{ votes: 1 }] }] });
    for (const action of ['close', 'publish']) expect((await adminPage.request.post(`/api/admin/events/${eventId}/${action}`, { headers: origin })).status()).toBe(200);
    const csv = await adminPage.request.get(`/api/admin/events/${eventId}/export`);
    expect(csv.status()).toBe(200);
    expect(await csv.text()).toContain('Duo Uji');
    await admin.close();
    await page.goto(`/events/${slug}/results`);
    await expect(page.getByRole('heading', { name: /Duo Uji/ })).toBeVisible();
    await expect(page.getByText(/Kandidat Alfa|Kandidat Beta/).first()).toBeVisible();
  });
});
