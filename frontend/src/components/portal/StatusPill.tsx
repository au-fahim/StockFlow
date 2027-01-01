/** The status label of the branch and team lists. */
export default function StatusPill({ status, tone = 'bg-[var(--portal-green-soft)] text-[var(--portal-ink)]' }: { status: string; tone?: string }) {
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${status === 'ACTIVE' ? tone : 'bg-slate-100 text-slate-600'}`}>{status}</span>;
}
