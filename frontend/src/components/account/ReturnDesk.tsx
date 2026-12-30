'use client';

import { api, type Me } from '@/libs/api';
import { useAction, useData } from '@/hook/useApi';
import { panel, small } from './ui';

interface Return {
  id: string;
  orderNumber: string;
  reason: string;
  status: string;
  items: { orderItemId: string; name: string; quantity: number; condition: string | null }[];
}
interface Refund {
  id: string;
  orderNumber: string;
  amount: string;
  status: string;
}

function Refunds({ version }: { version: string }) {
  const { data, error, load } = useData<Refund[]>(`/refunds?v=${version}`);
  const { run, busy, message } = useAction(load);
  const act = (id: string, action: string) => run(() => api(`/refunds/${id}/${action}`, 'POST'), 'Saved');
  return (
    <section className={panel}>
      <h2 className="text-xl font-bold mb-2">Refunds</h2>
      {(error || message) && <p role="status" className="text-sm mb-2">{error || message}</p>}
      {data?.length === 0 && <p className="text-muted text-sm">No refunds yet.</p>}
      {data?.map((f) => (
        <div key={f.id} className="flex flex-wrap items-center gap-2 py-3 border-t border-line text-sm">
          <p className="flex-1">{f.orderNumber}: ৳{f.amount} <span className="text-muted">({f.status})</span></p>
          {f.status === 'PENDING' && (
            <>
              <button type="button" className={small} disabled={busy} onClick={() => act(f.id, 'approve')}>Approve refund</button>
              <button type="button" className={small} disabled={busy} onClick={() => act(f.id, 'reject')}>Reject</button>
            </>
          )}
          {f.status === 'APPROVED' && (
            <button type="button" className={small} disabled={busy} onClick={() => act(f.id, 'process')}>Mark as paid back</button>
          )}
        </div>
      ))}
    </section>
  );
}

export default function ReturnDesk() {
  const me = useData<Me>('/auth/me');
  const { data, error, load } = useData<Return[]>('/returns');
  const { run, busy, message } = useAction(load);
  const role = me.data?.membership?.role;
  if (me.data && !role) return <p className={panel}>This page is for store staff.</p>;
  const decides = role === 'ADMIN' || role === 'MANAGER';

  return (
    <div className="space-y-6">
      {(error || message) && <p role="status" className={panel}>{error || message}</p>}
      <section className={panel}>
        <h2 className="text-xl font-bold mb-2">Return requests</h2>
        {data?.length === 0 && <p className="text-muted text-sm">No return requests.</p>}
        {data?.map((r) => (
          <div key={r.id} className="py-3 border-t border-line text-sm space-y-2">
            <p>
              <b>{r.orderNumber}</b>: {r.reason} <span className="text-muted">({r.status})</span>
            </p>
            <p className="text-muted">
              {r.items.map((i) => `${i.name} × ${i.quantity}${i.condition ? ` (${i.condition})` : ''}`).join(', ')}
            </p>
            <div className="flex flex-wrap gap-2">
              {r.status === 'REQUESTED' &&
                (['SELLABLE', 'DAMAGED'] as const).map((condition) => (
                  <button
                    key={condition}
                    type="button"
                    className={small}
                    disabled={busy}
                    onClick={() =>
                      run(() =>
                        api(`/returns/${r.id}/inspect`, 'POST', {
                          items: r.items.map((i) => ({ orderItemId: i.orderItemId, condition })),
                        }),
                      'Inspection saved')
                    }
                  >
                    Inspected: {condition.toLowerCase()}
                  </button>
                ))}
              {decides && r.status === 'INSPECTED' && (
                <button type="button" className={small} disabled={busy} onClick={() => run(() => api(`/returns/${r.id}/approve`, 'POST'), 'Return approved')}>
                  Approve return
                </button>
              )}
              {decides && (r.status === 'REQUESTED' || r.status === 'INSPECTED') && (
                <button
                  type="button"
                  className={small}
                  disabled={busy}
                  onClick={() => {
                    const note = window.prompt('Reason for rejecting');
                    if (note) run(() => api(`/returns/${r.id}/reject`, 'POST', { note }), 'Return rejected');
                  }}
                >
                  Reject
                </button>
              )}
              {decides && r.status === 'APPROVED' && (
                <button type="button" className={small} disabled={busy} onClick={() => run(() => api(`/returns/${r.id}/complete`, 'POST'), 'Return completed')}>
                  Complete
                </button>
              )}
            </div>
          </div>
        ))}
      </section>
      {role === 'ADMIN' && <Refunds version={data?.map((r) => r.status).join('') ?? ''} />}
    </div>
  );
}
