'use client';

import { toast } from 'sonner';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

type Tone = 'success' | 'error' | 'info';

function show(tone: Tone, title: string, description?: string) {
  const Icon = tone === 'success' ? CheckCircle2 : tone === 'error' ? AlertCircle : Info;
  const iconColor =
    tone === 'success'
      ? 'text-success'
      : tone === 'error'
        ? 'text-signal'
        : 'text-accent';

  toast.custom(
    (id) => (
      <div
        role={tone === 'error' ? 'alert' : 'status'}
        className="w-full sm:w-[380px] flex items-start gap-3 rounded-2xl bg-ink text-white p-3.5 shadow-[0_20px_50px_-12px_rgb(0_0_0/0.45)] ring-1 ring-white/10"
      >
        <Icon size={18} className={`shrink-0 mt-0.5 ${iconColor}`} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-snug">{title}</p>
          {description ? <p className="text-xs text-white/75 mt-0.5">{description}</p> : null}
        </div>
        <button
          type="button"
          onClick={() => toast.dismiss(id)}
          className="shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors"
          aria-label="Dismiss notification"
        >
          <X size={14} />
        </button>
      </div>
    ),
    { duration: tone === 'error' ? 5000 : 3500 },
  );
}

export const notify = {
  success: (title: string, description?: string) => show('success', title, description),
  error: (title: string, description?: string) => show('error', title, description),
  info: (title: string, description?: string) => show('info', title, description),
};
