import type { LucideIcon } from 'lucide-react';

interface QueueCardProps {
  icon: LucideIcon;
  title: string;
  description: string;
  children: React.ReactNode;
}

/** The frame of the return and refund lists. */
export default function QueueCard({ icon: Icon, title, description, children }: QueueCardProps) {
  return (
    <section className="rounded-2xl border bg-card shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]">
      <div className="flex items-center gap-3 border-b px-5 py-4 sm:px-6">
        <span className="flex size-9 items-center justify-center rounded-xl bg-[var(--portal-green-soft)] text-[var(--portal-ink)]"><Icon size={17} aria-hidden="true" /></span>
        <div>
          <h2 className="font-semibold text-[var(--portal-ink)]">{title}</h2>
          <p className="mt-1 text-xs text-[var(--portal-muted)]">{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}
