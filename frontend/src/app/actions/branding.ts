'use server';

import { updateTag } from 'next/cache';
import { cookies } from 'next/headers';
import { apiOrigin, BRANDING_TAG } from '@/libs/branding.server';

/** Makes the next page load read the saved branding. Only team members may clear the cache. */
export async function expireBranding() {
  const response = await fetch(`${apiOrigin}/api/v1/auth/me`, { headers: { cookie: (await cookies()).toString() }, cache: 'no-store' });
  if (!response.ok) return;
  const { data } = (await response.json()) as { data?: { memberships?: unknown[] } };
  if (data?.memberships?.length) updateTag(BRANDING_TAG);
}
