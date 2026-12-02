import { ZodError } from 'zod';

export class AppError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

export function sameOrigin(request: Request) {
  const expected = process.env.APP_ORIGIN || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : new URL(request.url).origin);
  if (request.headers.get('origin') !== new URL(expected).origin) throw new AppError(403, 'Asal permintaan tidak diizinkan.');
}

export async function body(request: Request, limit = 16384): Promise<unknown> {
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json' || !request.body) {
    throw new AppError(415, 'Gunakan format JSON.');
  }
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  try {
    let size = 0, text = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) { await reader.cancel(); throw new AppError(413, 'Data terlalu besar.'); }
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(400, 'JSON tidak valid.');
  }
}

export function errorResponse(error: unknown) {
  if (error instanceof AppError) return json({ error: error.message }, error.status);
  if (error instanceof ZodError) return json({ error: 'Data yang dikirim tidak valid.' }, 400);
  const code = (error as { code?: string } | null)?.code;
  if (code === 'P2002') return json({ error: 'Data tersebut sudah ada.' }, 409);
  if (code === 'P2025') return json({ error: 'Data tidak ditemukan.' }, 404);
  console.error('Votify request failed:', error instanceof Error ? error.name : 'unknown', code ?? '');
  return json({ error: 'Terjadi kesalahan. Coba lagi.' }, 500);
}
