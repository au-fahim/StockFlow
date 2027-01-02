'use server';

import { updateTag } from 'next/cache';

/**
 * Makes this browser forget the pages it has visited. It remembers that a guest was sent to the login page,
 * and would send them there again after signing in. No data uses this tag, so nothing else is reloaded.
 */
export async function forgetVisitedPages() {
  updateTag('visited-pages');
}
