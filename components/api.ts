export async function send<T = void>(url: string, body?: unknown, method = 'POST'): Promise<T> {
  const response = await fetch(url, { method, ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(typeof data?.error === 'string' ? data.error : 'Permintaan gagal. Coba lagi.');
  }
  return response.status === 204 ? undefined as T : response.json();
}

export function message(error: unknown) {
  return error instanceof Error && error.name !== 'TypeError' ? error.message : 'Koneksi gagal. Periksa jaringan dan coba lagi.';
}
