export type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const toneClasses: Record<BadgeTone, string> = {
  success: 'bg-success/10 text-success border-success/20',
  warning: 'bg-amber-500/10 text-amber-800 border-amber-500/25',
  danger: 'bg-signal/10 text-signal border-signal/20',
  info: 'bg-accent/10 text-accent border-accent/20',
  neutral: 'bg-well text-muted border-line',
};

export function statusTone(status?: string | null): BadgeTone {
  const s = (status ?? '').toUpperCase();
  if (['ACTIVE', 'APPROVED', 'COMPLETED', 'PAID', 'DELIVERED', 'IN_STOCK'].includes(s)) {
    return 'success';
  }
  if (['PENDING', 'PLACED', 'PREPARING', 'READY_FOR_PICKUP', 'OUT_FOR_DELIVERY', 'LOW_STOCK', 'PARTIAL'].includes(s)) {
    return 'warning';
  }
  if (['REJECTED', 'CANCELLED', 'SUSPENDED', 'DEACTIVATED', 'DELIVERY_FAILED', 'EXPIRED', 'OUT_OF_STOCK', 'FAILED'].includes(s)) {
    return 'danger';
  }
  if (['CONFIRMED', 'ADMIN', 'ONLINE', 'POS'].includes(s)) {
    return 'info';
  }
  return 'neutral';
}

export function StatusBadge({
  label,
  tone,
}: {
  label: string;
  tone?: BadgeTone;
}) {
  const resolved = tone ?? statusTone(label);
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${toneClasses[resolved]}`}
    >
      {label.replace(/_/g, ' ')}
    </span>
  );
}
