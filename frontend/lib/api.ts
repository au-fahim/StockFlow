// Small client for the backend response envelope. Calls go through the /api/v1 rewrite.
export async function api<T = unknown>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const call = () =>
    fetch(`/api/v1${path}`, {
      method,
      ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
    });
  let response = await call();
  if (response.status === 401 && !['/auth/login', '/auth/register'].includes(path)) {
    const refreshed = await fetch('/api/v1/auth/refresh', { method: 'POST' });
    if (refreshed.ok) response = await call();
  }
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(json.message || 'Request failed');
  return json.data as T;
}

export interface Me {
  userId: string;
  name: string;
  email: string;
  membership: { role: 'ADMIN' | 'MANAGER' | 'STAFF' } | null;
}
