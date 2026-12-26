'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { io } from 'socket.io-client';
import { api } from '@/lib/api';
import { useDashboard } from '@/components/dashboard/DashboardContext';
import { PageHeader } from '@/components/ui/PageHeader';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button, FormField, Select, Textarea } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { Sheet } from '@/components/ui/sheet';
import { notify } from '@/components/ui/notify';
import type { BranchItem } from './TeamBranchesManager';

type OrderStatus =
  | 'PENDING_BRANCH_CONFIRMATION'
  | 'CONFIRMED'
  | 'PROCESSING'
  | 'READY_FOR_PICKUP'
  | 'OUT_FOR_DELIVERY'
  | 'COMPLETED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'DELIVERY_FAILED';

interface OrderSummary {
  id: string;
  orderNumber: string;
  source: 'ONLINE' | 'POS';
  status: OrderStatus;
  paymentStatus?: string;
  fulfillmentType?: 'PICKUP' | 'DELIVERY';
  totalAmount: number | string;
  branchId: string;
  branch?: { id: string; name: string; code: string };
  customer?: { name?: string; email?: string };
  createdAt: string;
}

interface OrderDetail extends OrderSummary {
  items?: Array<{
    id: string;
    productName?: string;
    variantName?: string;
    sku?: string;
    quantity: number;
    unitPrice: number | string;
    lineTotal: number | string;
  }>;
  statusHistory?: Array<{
    id: string;
    fromStatus?: string | null;
    toStatus: string;
    reason?: string | null;
    createdAt: string;
  }>;
}

const NEXT_STATUSES: Partial<Record<OrderStatus, Array<{ status: string; label: string }>>> = {
  CONFIRMED: [{ status: 'PROCESSING', label: 'Start Processing' }],
  PROCESSING: [
    { status: 'READY_FOR_PICKUP', label: 'Ready for Pickup' },
    { status: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
  ],
  READY_FOR_PICKUP: [{ status: 'COMPLETED', label: 'Mark Completed' }],
  OUT_FOR_DELIVERY: [
    { status: 'COMPLETED', label: 'Mark Completed' },
    { status: 'DELIVERY_FAILED', label: 'Delivery Failed' },
  ],
};

const STATUS_TABS: Array<{ value: '' | OrderStatus; label: string }> = [
  { value: '', label: 'All' },
  { value: 'PENDING_BRANCH_CONFIRMATION', label: 'Pending' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'PROCESSING', label: 'Processing' },
  { value: 'READY_FOR_PICKUP', label: 'Ready' },
  { value: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'REJECTED', label: 'Rejected' },
];

export default function BranchOrderQueue() {
  const { businessId, loading: authLoading } = useDashboard();

  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [branchId, setBranchId] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | OrderStatus>('PENDING_BRANCH_CONFIRMATION');
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [loading, setLoading] = useState(false);

  // Detail drawer
  const [selected, setSelected] = useState<OrderDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Reject modal (requires reason)
  const [rejectTarget, setRejectTarget] = useState<OrderSummary | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!businessId) return;
    api<BranchItem[]>(`/businesses/${businessId}/branches`)
      .then(setBranches)
      .catch(() => undefined);
  }, [businessId]);

  const loadOrders = useCallback(async () => {
    if (!businessId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '50' });
      if (branchId) params.set('branchId', branchId);
      if (statusFilter) params.set('status', statusFilter);
      const list = await api<OrderSummary[]>(
        `/businesses/${businessId}/orders?${params.toString()}`,
      );
      setOrders(list);
    } catch (err) {
      notify.error('Failed to load orders', (err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [businessId, branchId, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadOrders();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadOrders]);

  // Real-time refresh when order or inventory events arrive
  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SOCKET_URL;
    if (!url || !businessId) return;
    const socket = io(url, {
      auth: (send) => {
        api<{ token: string }>('/auth/socket-token')
          .then(send)
          .catch(() => send({}));
      },
    });
    socket.on('order.created', loadOrders);
    socket.on('order.updated', loadOrders);
    return () => {
      socket.disconnect();
    };
  }, [businessId, loadOrders]);

  const openOrderDetail = async (row: OrderSummary) => {
    if (!businessId) return;
    setSelected(row);
    setDetailLoading(true);
    try {
      const detail = await api<OrderDetail>(`/businesses/${businessId}/orders/${row.id}`);
      setSelected(detail);
    } catch (err) {
      notify.error('Failed to load order details', (err as Error).message);
    } finally {
      setDetailLoading(false);
    }
  };

  const confirmOrder = async (orderId: string) => {
    if (!businessId) return;
    setBusy(true);
    try {
      await api(`/businesses/${businessId}/orders/${orderId}/confirm`, 'POST');
      notify.success('Order confirmed');
      await loadOrders();
      if (selected?.id === orderId) {
        const updated = await api<OrderDetail>(`/businesses/${businessId}/orders/${orderId}`);
        setSelected(updated);
      }
    } catch (err) {
      notify.error('Could not confirm order', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const submitReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessId || !rejectTarget) return;
    setBusy(true);
    try {
      await api(`/businesses/${businessId}/orders/${rejectTarget.id}/reject`, 'POST', {
        reason: rejectReason.trim(),
      });
      notify.success('Order rejected and stock reservation released');
      const rejectedId = rejectTarget.id;
      setRejectTarget(null);
      setRejectReason('');
      await loadOrders();
      if (selected?.id === rejectedId) setSelected(null);
    } catch (err) {
      notify.error('Could not reject order', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const transitionStatus = async (orderId: string, status: string) => {
    if (!businessId) return;
    setBusy(true);
    try {
      await api(`/businesses/${businessId}/orders/${orderId}/status`, 'PATCH', { status });
      notify.success(`Order updated to ${status.replace(/_/g, ' ')}`);
      await loadOrders();
      if (selected?.id === orderId) {
        const updated = await api<OrderDetail>(`/businesses/${businessId}/orders/${orderId}`);
        setSelected(updated);
      }
    } catch (err) {
      notify.error('Status update failed', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (authLoading) return <div className="p-8 text-sm text-muted">Loading workspace...</div>;
  if (!businessId) {
    return (
      <div className="bg-white rounded-2xl border border-line p-8 text-center">
        <p className="font-semibold text-ink">No active business workspace</p>
      </div>
    );
  }

  const columns: Column<OrderSummary>[] = [
    {
      key: 'orderNumber',
      header: 'Order',
      render: (o) => (
        <div>
          <p className="font-mono font-semibold text-ink">{o.orderNumber}</p>
          <p className="text-xs text-muted">{new Date(o.createdAt).toLocaleString()}</p>
        </div>
      ),
    },
    {
      key: 'source',
      header: 'Source',
      render: (o) => <StatusBadge label={o.source} />,
    },
    {
      key: 'branch',
      header: 'Branch',
      render: (o) => <span className="text-sm">{o.branch?.name ?? o.branchId.slice(0, 8)}</span>,
    },
    {
      key: 'status',
      header: 'Order Status',
      render: (o) => <StatusBadge label={o.status} />,
    },
    {
      key: 'total',
      header: 'Total',
      align: 'right',
      render: (o) => <span className="font-semibold">৳{Number(o.totalAmount).toFixed(2)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (o) => (
        <div
          className="inline-flex items-center gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          {o.status === 'PENDING_BRANCH_CONFIRMATION' ? (
            <>
              <Button size="sm" disabled={busy} onClick={() => confirmOrder(o.id)}>
                Confirm
              </Button>
              <Button
                size="sm"
                variant="danger"
                disabled={busy}
                onClick={() => {
                  setRejectTarget(o);
                  setRejectReason('');
                }}
              >
                Reject
              </Button>
            </>
          ) : (
            (NEXT_STATUSES[o.status] ?? []).map((next) => (
              <Button
                key={next.status}
                size="sm"
                variant={next.status === 'DELIVERY_FAILED' ? 'danger' : 'secondary'}
                disabled={busy}
                onClick={() => transitionStatus(o.id, next.status)}
              >
                {next.label}
              </Button>
            ))
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Fulfillment"
        title="Branch Order Queue"
        description="Verify, confirm, or reject incoming orders and advance fulfillment status."
        actions={
          <Button variant="secondary" onClick={loadOrders} disabled={loading}>
            <RefreshCw size={15} />
            Refresh
          </Button>
        }
      />

      {/* Branch Filter + Status Tabs */}
      <div className="bg-white p-4 rounded-2xl border border-line mb-6 space-y-4">
        <div className="w-full sm:w-72">
          <FormField label="Filter by Branch" htmlFor="order-branch">
            <Select id="order-branch" value={branchId} onChange={(e) => setBranchId(e.target.value)}>
              <option value="">All permitted branches</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.code})
                </option>
              ))}
            </Select>
          </FormField>
        </div>

        <div className="flex flex-wrap gap-2" role="tablist">
          {STATUS_TABS.map((t) => (
            <button
              key={t.label}
              type="button"
              role="tab"
              aria-selected={statusFilter === t.value}
              onClick={() => setStatusFilter(t.value)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === t.value
                  ? 'bg-ink text-white'
                  : 'bg-well/60 text-ink hover:bg-well'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <DataTable
        columns={columns}
        data={orders}
        rowKey={(o) => o.id}
        loading={loading}
        onRowClick={openOrderDetail}
        emptyTitle="No orders in this queue"
        emptyDescription="Switch status tabs or branch filters to view other orders."
      />

      {/* Order Detail Drawer */}
      <Sheet
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
        title={selected ? `Order ${selected.orderNumber}` : 'Order Details'}
        description={selected?.branch?.name}
      >
        {selected ? (
          <div className="p-6 space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge label={selected.status} />
              <StatusBadge label={selected.source} />
              {selected.paymentStatus ? <StatusBadge label={selected.paymentStatus} /> : null}
            </div>

            {selected.status === 'PENDING_BRANCH_CONFIRMATION' ? (
              <div className="flex gap-2">
                <Button disabled={busy} onClick={() => confirmOrder(selected.id)}>
                  Confirm Order
                </Button>
                <Button
                  variant="danger"
                  disabled={busy}
                  onClick={() => {
                    setRejectTarget(selected);
                    setRejectReason('');
                  }}
                >
                  Reject Order
                </Button>
              </div>
            ) : null}

            {detailLoading ? (
              <p className="text-sm text-muted">Loading order details...</p>
            ) : (
              <>
                {selected.items && selected.items.length > 0 ? (
                  <div>
                    <h3 className="text-xs uppercase tracking-wider font-semibold text-muted mb-2">
                      Items
                    </h3>
                    <div className="divide-y divide-line border border-line rounded-xl bg-white">
                      {selected.items.map((item) => (
                        <div key={item.id} className="p-3 flex justify-between gap-3 text-sm">
                          <div>
                            <p className="font-medium text-ink">
                              {item.productName ?? 'Item'}
                              {item.variantName ? ` · ${item.variantName}` : ''}
                            </p>
                            <p className="text-xs text-muted">
                              Qty: {item.quantity} × ৳{Number(item.unitPrice).toFixed(2)}
                            </p>
                          </div>
                          <span className="font-semibold">
                            ৳{Number(item.lineTotal).toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {selected.statusHistory && selected.statusHistory.length > 0 ? (
                  <div>
                    <h3 className="text-xs uppercase tracking-wider font-semibold text-muted mb-2">
                      Status History
                    </h3>
                    <div className="space-y-2">
                      {selected.statusHistory.map((h) => (
                        <div key={h.id} className="p-3 rounded-xl bg-white border border-line text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <StatusBadge label={h.toStatus} />
                            <span className="text-muted">
                              {new Date(h.createdAt).toLocaleString()}
                            </span>
                          </div>
                          {h.reason ? <p className="text-ink mt-1.5">{h.reason}</p> : null}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </div>
        ) : null}
      </Sheet>

      {/* Reject Order Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => {
          if (!open) setRejectTarget(null);
        }}
        title="Reject Order"
        description={`Rejecting ${rejectTarget?.orderNumber ?? 'order'} will release its stock reservation.`}
      >
        <form onSubmit={submitReject} className="space-y-4">
          <FormField label="Rejection Reason" htmlFor="reject-order-reason" required>
            <Textarea
              id="reject-order-reason"
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Out of stock or unable to fulfill at this branch..."
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" disabled={busy}>
              {busy ? 'Rejecting...' : 'Reject Order'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
