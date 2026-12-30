'use client';

import { useState } from 'react';
import { api, type Me } from '@/libs/api';
import { useAction, useData } from '@/hook/useApi';
import { field, panel, small } from './ui';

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
  const { run, busy } = useAction(load);
  const act = (id: string, action: string) => run(() => api(`/refunds/${id}/${action}`, 'POST'), 'Saved');
  return (
    <section className={panel}>
      <h2 className="text-xl font-bold mb-2">Refunds</h2>
      {error && <p role="alert" className="text-sm mb-2">{error}</p>}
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
  const { run, busy } = useAction(load);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const role = me.data?.membership?.role;
  if (me.data && !role) return <p className={panel}>This page is for store staff.</p>;
  const decides = role === 'ADMIN' || role === 'MANAGER';

  return (
    <div className="space-y-6">
      {error && <p role="alert" className={panel}>{error}</p>}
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
                  onClick={() => setRejecting(rejecting === r.id ? null : r.id)}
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
            {rejecting === r.id && (
              <form
                className="flex flex-wrap gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  const note = String(new FormData(event.currentTarget).get('note')).trim();
                  void run(async () => {
                    await api(`/returns/${r.id}/reject`, 'POST', { note });
                    setRejecting(null);
                  }, 'Return rejected');
                }}
              >
                <input name="note" required autoFocus maxLength={300} aria-label="Reason for rejecting" placeholder="Reason for rejecting" className={`${field} min-w-48 flex-1`} />
                <button type="submit" className={small} disabled={busy}>Confirm rejection</button>
              </form>
            )}
          </div>
        ))}
      </section>
      {role === 'ADMIN' && <Refunds version={data?.map((r) => r.status).join('') ?? ''} />}
    </div>
  );
}
