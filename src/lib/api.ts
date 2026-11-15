import { auth } from '@/lib/firebase';

async function bearer() {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error('Kirjautuminen puuttuu');
  return `Bearer ${token}`;
}

/** Fetches a protected file, such as a game icon, as a blob. */
export async function apiBlob(path: string): Promise<Blob> {
  const response = await fetch(path, {
    headers: { Authorization: await bearer() },
  });
  if (!response.ok) throw new Error('Pyyntö epäonnistui');
  return response.blob();
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', await bearer());
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const response = await fetch(path, { ...init, headers });
  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as {
      error?: string;
    };
    throw new Error(data.error || 'Pyyntö epäonnistui');
  }
  return (await response.json()) as T;
}
