'use client';

import type { PageMeta } from '@/libs/api';

interface PageButtonsProps {
  /** What the pages are of, for screen readers. */
  label: string;
  meta: PageMeta | undefined;
  onPage: (page: number) => void;
}

const button = 'inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm hover:bg-well disabled:opacity-50';

/** Previous and Next below a customer's list. The list around it has `data-paged`, so its top comes into view again. */
export default function PageButtons({ label, meta, onPage }: PageButtonsProps) {
  if (!meta || meta.totalPages <= 1) return null;

  const open = (event: React.MouseEvent, page: number) => {
    const list = event.currentTarget.closest('[data-paged]');
    onPage(page);
    if (list && list.getBoundingClientRect().top < 0) list.scrollIntoView();
  };

  return (
    <nav aria-label={label} className="mt-4 flex items-center justify-between gap-3">
      <button type="button" className={button} disabled={meta.page <= 1} onClick={(event) => open(event, meta.page - 1)}>Previous</button>
      <p role="status" className="text-center text-sm text-muted">Page {meta.page} of {meta.totalPages}</p>
      <button type="button" className={button} disabled={meta.page >= meta.totalPages} onClick={(event) => open(event, meta.page + 1)}>Next</button>
    </nav>
  );
}
