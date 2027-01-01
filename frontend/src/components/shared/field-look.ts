interface Look {
  box?: string;
  label: string;
  input: string;
}

export const fieldLook = {
  store: {
    label: 'block font-medium mb-2',
    input: 'w-full px-4 py-3 bg-card border border-line rounded focus:outline-none focus:border-accent',
  },
  compact: {
    label: 'block text-sm font-medium',
    input: 'mt-1 w-full px-4 py-3 bg-card border border-line rounded focus:outline-none focus:border-accent',
  },
  /** The label on the left and a short number on the right. */
  row: {
    box: 'flex flex-wrap items-center gap-x-3',
    label: 'flex-1',
    input: 'w-24 px-4 py-3 bg-card border border-line rounded focus:outline-none focus:border-accent',
  },
  filter: {
    label: 'block text-xs text-muted',
    input: 'mt-1 h-11 w-full rounded-xl border border-line bg-card px-3 text-sm text-ink',
  },
  review: {
    label: 'block text-sm font-medium',
    input: 'mt-2 w-full rounded-xl border border-line bg-card p-3 font-normal',
  },
  portal: {
    label: 'block text-sm font-medium text-[var(--portal-ink)]',
    input: 'mt-1.5 w-full rounded-xl border px-3.5 py-3 text-sm font-medium text-[var(--portal-ink)] outline-none focus:border-[var(--portal-green)]',
  },
  /** Portal cards and dialogs. */
  panel: {
    box: 'text-xs',
    label: 'block text-xs font-semibold text-[var(--portal-ink)]',
    input: 'mt-1.5 w-full rounded-xl border bg-card px-3 py-2.5 text-sm font-normal text-[var(--portal-text)] outline-none focus:ring-2 focus:ring-[var(--portal-green)]/30 disabled:bg-[var(--portal-canvas)]',
  },
  /** The forms beside the lists of the catalog. */
  catalog: {
    box: 'text-xs',
    label: 'block text-xs font-semibold text-[var(--portal-ink)]',
    input: 'mt-1.5 w-full rounded-xl border bg-card px-3 py-2.5 text-sm font-semibold text-[var(--portal-text)] outline-none focus:ring-2 focus:ring-[var(--portal-green)]/30',
  },
  /** The forms that create branches and team accounts. */
  setup: {
    label: 'block text-sm font-medium text-[var(--portal-text)]',
    input: 'mt-1 w-full rounded-xl border bg-card px-3.5 py-2.5 text-sm font-medium text-[var(--portal-text)] placeholder:text-[var(--portal-muted)] focus:border-[var(--portal-green)] focus:outline-none focus:ring-2 focus:ring-[var(--portal-green)]/15',
  },
  /** The storefront settings, and the banners inside them. */
  settings: {
    box: 'text-sm',
    label: 'block text-sm font-semibold',
    input: 'mt-2 w-full rounded-xl border px-3 py-2.5 text-sm font-normal',
  },
  banner: {
    label: 'block text-xs font-medium',
    input: 'w-full rounded-lg border px-3 py-2 text-sm',
  },
  /** The dates of a report. */
  period: {
    box: 'w-min text-xs',
    label: 'block text-xs font-medium text-[var(--portal-muted)]',
    input: 'mt-1 block rounded-lg border bg-card px-2.5 py-2 text-sm font-medium text-[var(--portal-text)]',
  },
  /** A returned item with its choice on the right. */
  condition: {
    box: 'flex items-center justify-between gap-3 rounded-xl border p-3 text-sm',
    label: 'min-w-0 break-words font-medium text-[var(--portal-ink)]',
    input: 'shrink-0 rounded-lg border bg-card px-2.5 py-2 text-xs',
  },
  /** The shopping assistant, with its button on the right. */
  chat: {
    box: 'min-w-0 flex-1',
    label: 'sr-only',
    input: 'w-full px-4 py-3 bg-card border border-line rounded focus:outline-none focus:border-accent',
  },
  /** With an icon on the left. */
  scan: {
    label: 'sr-only',
    input: 'block w-full rounded-xl border py-2.5 pl-9 pr-3 text-sm',
  },
} satisfies Record<string, Look>;

export type FieldTheme = keyof typeof fieldLook;

export const lookOf = (theme: FieldTheme): Look => fieldLook[theme];
