import type { LucideIcon } from 'lucide-react';

export interface Metric {
  label: string;
  value: string | number;
  icon: LucideIcon;
}

export default function MetricCards({ label, metrics }: { label: string; metrics: Metric[] }) {
  return (
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label={label}>
      {metrics.map(({ label: name, value, icon: Icon }) => (
        <article key={name} className="rounded-2xl border bg-card p-5 shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-[var(--portal-muted)]">{name}</p>
            <span className="flex size-9 items-center justify-center rounded-xl bg-[var(--portal-green-soft)] text-[var(--portal-ink)]"><Icon size={17} aria-hidden="true" /></span>
          </div>
          <p className="mt-4 break-words text-2xl font-semibold tracking-tight text-[var(--portal-ink)]">{value}</p>
        </article>
      ))}
    </section>
  );
}
