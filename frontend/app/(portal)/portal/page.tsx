import { Boxes, Building2, ClipboardList, Users } from 'lucide-react';

const areas = [
  { title: 'Branches and teams', description: 'Manage business access and branch assignments.', icon: Users },
  { title: 'Catalog and inventory', description: 'Maintain products and keep branch stock in view.', icon: Boxes },
  { title: 'Orders and operations', description: 'Support daily order handling and point of sale.', icon: ClipboardList },
];

export default function PortalHomePage() {
  return (
    <div className="mx-auto w-full max-w-[1440px]">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--portal-green)]">Workspace</p>
          <h1 className="text-3xl font-semibold tracking-tight text-[var(--portal-ink)] sm:text-4xl">Overview</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--portal-muted)]">
            Your StockFlow management workspace for branches, stock, and daily operations.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border bg-white px-3.5 py-2 text-xs font-medium text-[var(--portal-muted)]">
          <Building2 size={15} className="text-[var(--portal-green)]" aria-hidden="true" />
          Business workspace
        </span>
      </div>

      <section className="rounded-2xl border bg-white p-5 shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)] sm:p-7" aria-labelledby="workspace-status-title">
        <div className="flex items-start gap-4">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[var(--portal-green-soft)] text-[var(--portal-ink)]">
            <Building2 size={21} aria-hidden="true" />
          </div>
          <div>
            <h2 id="workspace-status-title" className="text-lg font-semibold text-[var(--portal-ink)]">Your operations, in one place</h2>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-[var(--portal-muted)]">
              This portal foundation is ready. Business and branch data will appear here after membership and API access are connected.
            </p>
          </div>
        </div>
      </section>

      <section className="mt-8" aria-labelledby="portal-areas-title">
        <div className="mb-4">
          <h2 id="portal-areas-title" className="text-base font-semibold text-[var(--portal-ink)]">Management areas</h2>
          <p className="mt-1 text-sm text-[var(--portal-muted)]">Shared workflows will be added in the next portal steps.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {areas.map(({ title, description, icon: Icon }) => (
            <article key={title} className="rounded-2xl border bg-white p-5 shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]">
              <div className="mb-5 flex size-10 items-center justify-center rounded-xl bg-[var(--portal-green-soft)] text-[var(--portal-ink)]">
                <Icon size={19} aria-hidden="true" />
              </div>
              <h3 className="font-semibold text-[var(--portal-ink)]">{title}</h3>
              <p className="mt-1.5 text-sm leading-6 text-[var(--portal-muted)]">{description}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
