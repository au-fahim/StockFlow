import { Inbox, type LucideIcon } from 'lucide-react';

const bone = 'rounded-md bg-foreground/10 motion-safe:animate-pulse';
const widths = ['w-3/4', 'w-1/2', 'w-2/3', 'w-5/6'];

export function Loading({ label = 'Loading…', rows = 3, className = 'p-5' }: { label?: string; rows?: number; className?: string }) {
  return (
    <div role="status" className={className}>
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="space-y-5">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="flex items-center gap-4">
            <div className="min-w-0 flex-1 space-y-2">
              <div className={`h-4 ${widths[index % widths.length]} ${bone}`} />
              <div className={`h-3 w-1/3 ${bone}`} />
            </div>
            <div className={`h-6 w-16 shrink-0 ${bone}`} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ProductGridLoading({ label = 'Loading products…', count = 8, className = '' }: { label?: string; count?: number; className?: string }) {
  return (
    <div role="status" className={className}>
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: count }, (_, index) => (
          <div key={index}>
            <div className={`aspect-[3/2] rounded-2xl! ${bone}`} />
            <div className={`mt-3 h-3 w-1/3 ${bone}`} />
            <div className={`mt-2 h-4 w-3/4 ${bone}`} />
            <div className={`mt-3 h-4 w-1/4 ${bone}`} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ProductLoading() {
  return (
    <div role="status" className="container mx-auto grid max-w-6xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-2">
      <span className="sr-only">Loading product…</span>
      <div aria-hidden="true" className={`aspect-[4/5] rounded-3xl! ${bone}`} />
      <div aria-hidden="true" className="space-y-5 lg:py-8">
        <div className={`h-3 w-24 ${bone}`} />
        <div className={`h-12 w-3/4 ${bone}`} />
        <div className={`h-7 w-32 ${bone}`} />
        <div className={`h-20 w-full ${bone}`} />
        <div className={`h-14 w-full rounded-full! ${bone}`} />
      </div>
    </div>
  );
}

export function Empty({ children, icon: Icon = Inbox, className = '' }: { children: React.ReactNode; icon?: LucideIcon; className?: string }) {
  return (
    <div className={`flex flex-col items-center gap-3 px-5 py-10 text-center text-sm text-muted-foreground ${className}`}>
      <span className="grid size-11 place-items-center rounded-full bg-foreground/6"><Icon size={20} strokeWidth={1.7} aria-hidden="true" /></span>
      <p className="max-w-sm">{children}</p>
    </div>
  );
}
