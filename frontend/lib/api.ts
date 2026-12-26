// Small client for the backend response envelope. Calls go through the /api/v1 rewrite.
export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;

  constructor(message: string, status = 500, errors?: Record<string, string[]>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }
}

export async function api<T = unknown>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const call = () =>
    fetch(`/api/v1${path}`, {
      method,
      ...(body !== undefined
        ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
        : {}),
    });
  let response = await call();
  if (response.status === 401 && !['/auth/login', '/auth/register'].includes(path)) {
    const refreshed = await fetch('/api/v1/auth/refresh', { method: 'POST' });
    if (refreshed.ok) response = await call();
  }
  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(json.message || 'Request failed', response.status, json.errors);
  }
  return json.data as T;
}

export type BusinessRole = 'ADMIN' | 'MANAGER' | 'STAFF';

export interface BusinessMembership {
  id?: string;
  businessId: string;
  businessName?: string;
  role: BusinessRole;
  status?: string;
}

export interface Me {
  userId: string;
  sessionId?: string;
  name: string;
  email: string;
  memberships?: BusinessMembership[];
  membership: BusinessMembership | null;
}
