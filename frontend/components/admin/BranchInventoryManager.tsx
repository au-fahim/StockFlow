'use client';

import { useCallback, useEffect, useState } from 'react';
import { History, PackageCheck, RefreshCw, SlidersHorizontal } from 'lucide-react';
import { io } from 'socket.io-client';
import { api } from '@/lib/api';
import { useDashboard } from '@/components/dashboard/DashboardContext';
import { PageHeader } from '@/components/ui/PageHeader';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button, FormField, Input, Select, Textarea } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { Sheet } from '@/components/ui/sheet';
import { notify } from '@/components/ui/notify';
import type { BranchItem } from './TeamBranchesManager';

interface InventoryRow {
  id?: string;
  variantId: string;
  branchId: string;
  onHandQty: number;
  reservedQty: number;
  damagedQty: number;
  availableQty?: number;
  lowStockThreshold?: number;
  isLowStock?: boolean;
  variant?: {
    id: string;
    sku: string;
    name?: string;
    barcode?: string | null;
    product?: { id: string; name: string };
  };
}

interface LedgerEntry {
  id: string;
  movementType: string;
  quantityDelta: number;
  balanceAfter?: number;
  referenceType?: string | null;
  referenceId?: string | null;
  notes?: string | null;
  createdAt: string;
}

interface AdjustmentRequest {
  id: string;
  branchId: string;
  variantId: string;
  requestedDelta: number;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  createdAt: string;
  branch?: { name: string; code: string };
  variant?: { sku: string; name?: string; product?: { name: string } };
}

type TabKey = 'stock' | 'adjustments';

export default function BranchInventoryManager() {
  const { businessId, isAdmin, isManager, loading: authLoading } = useDashboard();
  const canApprove = isAdmin || isManager;

  const [tab, setTab] = useState<TabKey>('stock');
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [branchId, setBranchId] = useState('');
  const [search, setSearch] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [items, setItems] = useState<InventoryRow[]>([]);
  const [adjustments, setAdjustments] = useState<AdjustmentRequest[]>([]);
  const [loading, setLoading] = useState(false);

  // Ledger drawer
  const [ledgerTarget, setLedgerTarget] = useState<InventoryRow | null>(null);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [ledgerLoading, setLedgerLoading] = useState(false);

  // Request adjustment modal
  const [adjustModal, setAdjustModal] = useState<InventoryRow | null>(null);
  const [adjustDelta, setAdjustDelta] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [saving, setSaving] = useState(false);

  // Reject adjustment modal
  const [rejectTarget, setRejectTarget] = useState<AdjustmentRequest | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  useEffect(() => {
    if (!businessId) return;
    api<BranchItem[]>(`/businesses/${businessId}/branches`)
      .then((list) => {
        setBranches(list);
        if (list.length > 0 && !branchId) setBranchId(list[0].id);
      })
      .catch((err) => notify.error('Failed to load branches', (err as Error).message));
  }, [businessId, branchId]);

  const loadInventory = useCallback(async () => {
    if (!businessId || !branchId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '50' });
      if (search.trim()) params.set('search', search.trim());
      if (lowStockOnly) params.set('lowStockOnly', 'true');
      const list = await api<InventoryRow[]>(
        `/businesses/${businessId}/branches/${branchId}/inventory?${params.toString()}`,
      );
      setItems(list);
    } catch (err) {
      notify.error('Failed to load inventory', (err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [businessId, branchId, search, lowStockOnly]);

  const loadAdjustments = useCallback(async () => {
    if (!businessId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '50' });
      if (branchId) params.set('branchId', branchId);
      const list = await api<AdjustmentRequest[]>(
        `/businesses/${businessId}/stock-adjustment-requests?${params.toString()}`,
      );
      setAdjustments(list);
    } catch (err) {
      notify.error('Failed to load adjustment requests', (err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [businessId, branchId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (tab === 'stock' && branchId) void loadInventory();
      if (tab === 'adjustments' && businessId) void loadAdjustments();
    }, 0);
    return () => clearTimeout(timer);
  }, [tab, branchId, businessId, loadInventory, loadAdjustments]);

  // Real-time inventory refresh (SF-142)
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
    socket.on('inventory.updated', () => {
      if (tab === 'stock') loadInventory();
      if (tab === 'adjustments') loadAdjustments();
    });
    return () => {
      socket.disconnect();
    };
  }, [businessId, tab, loadInventory, loadAdjustments]);

  const openLedger = async (row: InventoryRow) => {
    if (!businessId || !branchId) return;
    setLedgerTarget(row);
    setLedgerLoading(true);
    try {
      const entries = await api<LedgerEntry[]>(
        `/businesses/${businessId}/branches/${branchId}/inventory-ledger?variantId=${row.variantId}&limit=50`,
      );
      setLedger(entries);
    } catch (err) {
      notify.error('Failed to load ledger', (err as Error).message);
    } finally {
      setLedgerLoading(false);
    }
  };

  const submitAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessId || !branchId || !adjustModal) return;
    const delta = Number.parseInt(adjustDelta, 10);
    if (!Number.isFinite(delta) || delta === 0) {
      notify.error('Invalid quantity', 'Enter a non-zero integer delta.');
      return;
    }
    setSaving(true);
    try {
      await api(`/businesses/${businessId}/stock-adjustment-requests`, 'POST', {
        branchId,
        variantId: adjustModal.variantId,
        requestedDelta: delta,
        reason: adjustReason.trim(),
      });
      notify.success('Adjustment request submitted');
      setAdjustModal(null);
      setAdjustDelta('');
      setAdjustReason('');
      if (tab === 'adjustments') await loadAdjustments();
    } catch (err) {
      notify.error('Request failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const approveAdjustment = async (id: string) => {
    if (!businessId) return;
    try {
      await api(`/businesses/${businessId}/stock-adjustment-requests/${id}/approve`, 'POST');
      notify.success('Adjustment approved and applied to ledger');
      await Promise.all([loadAdjustments(), loadInventory()]);
    } catch (err) {
      notify.error('Approval failed', (err as Error).message);
    }
  };

  const submitRejectAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessId || !rejectTarget) return;
    setSaving(true);
    try {
      await api(
        `/businesses/${businessId}/stock-adjustment-requests/${rejectTarget.id}/reject`,
        'POST',
        { reason: rejectReason.trim() },
      );
      notify.success('Adjustment request rejected');
      setRejectTarget(null);
      setRejectReason('');
      await loadAdjustments();
    } catch (err) {
      notify.error('Rejection failed', (err as Error).message);
    } finally {
      setSaving(false);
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

  const stockColumns: Column<InventoryRow>[] = [
    {
      key: 'product',
      header: 'Product / Variant',
      render: (r) => (
        <div>
          <p className="font-medium text-ink">{r.variant?.product?.name ?? 'Variant'}</p>
          <p className="text-xs text-muted font-mono">
            SKU: {r.variant?.sku ?? r.variantId}
            {r.variant?.name ? ` · ${r.variant.name}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'onHand',
      header: 'On Hand',
      align: 'right',
      render: (r) => <span className="font-medium">{r.onHandQty}</span>,
    },
    {
      key: 'reserved',
      header: 'Reserved',
      align: 'right',
      render: (r) => <span className="text-muted">{r.reservedQty}</span>,
    },
    {
      key: 'damaged',
      header: 'Damaged',
      align: 'right',
      render: (r) => <span className="text-muted">{r.damagedQty}</span>,
    },
    {
      key: 'available',
      header: 'Available',
      align: 'right',
      render: (r) => {
        const available = r.availableQty ?? Math.max(0, r.onHandQty - r.reservedQty - r.damagedQty);
        const low = r.isLowStock ?? available <= (r.lowStockThreshold ?? 5);
        return (
          <div className="inline-flex items-center gap-2 justify-end">
            <span className="font-bold text-ink">{available}</span>
            {low ? <StatusBadge label="LOW_STOCK" /> : null}
          </div>
        );
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center gap-2">
          <Button size="sm" variant="ghost" onClick={() => openLedger(r)}>
            <History size={14} />
            Ledger
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setAdjustModal(r);
              setAdjustDelta('');
              setAdjustReason('');
            }}
          >
            Adjust
          </Button>
        </div>
      ),
    },
  ];

  const adjustmentColumns: Column<AdjustmentRequest>[] = [
    {
      key: 'variant',
      header: 'Item',
      render: (a) => (
        <div>
          <p className="font-medium text-ink">{a.variant?.product?.name ?? a.variantId}</p>
          <p className="text-xs text-muted font-mono">{a.variant?.sku ?? ''}</p>
        </div>
      ),
    },
    {
      key: 'delta',
      header: 'Delta',
      align: 'right',
      render: (a) => (
        <span className={`font-bold ${a.requestedDelta > 0 ? 'text-success' : 'text-signal'}`}>
          {a.requestedDelta > 0 ? `+${a.requestedDelta}` : a.requestedDelta}
        </span>
      ),
    },
    {
      key: 'reason',
      header: 'Reason',
      render: (a) => <span className="text-sm text-ink">{a.reason}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (a) => <StatusBadge label={a.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (a) =>
        canApprove && a.status === 'PENDING' ? (
          <div className="inline-flex items-center gap-2">
            <Button size="sm" onClick={() => approveAdjustment(a.id)}>
              Approve
            </Button>
            <Button size="sm" variant="danger" onClick={() => setRejectTarget(a)}>
              Reject
            </Button>
          </div>
        ) : (
          <span className="text-xs text-muted">{new Date(a.createdAt).toLocaleDateString()}</span>
        ),
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Inventory"
        title="Branch Inventory"
        description="Inspect live branch stock balances, variant ledger history, and adjustment requests."
        actions={
          <Button
            variant="secondary"
            onClick={() => (tab === 'stock' ? loadInventory() : loadAdjustments())}
            disabled={loading}
          >
            <RefreshCw size={15} />
            Refresh
          </Button>
        }
      />

      {/* Filter & Branch Bar */}
      <div className="bg-white p-4 rounded-2xl border border-line mb-6 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
        <FormField label="Branch" htmlFor="inv-branch">
          <Select id="inv-branch" value={branchId} onChange={(e) => setBranchId(e.target.value)}>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.code})
              </option>
            ))}
          </Select>
        </FormField>
        {tab === 'stock' ? (
          <>
            <FormField label="Search SKU or Product" htmlFor="inv-search">
              <Input
                id="inv-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search..."
              />
            </FormField>
            <label className="inline-flex items-center gap-2.5 h-10 px-3 rounded-xl border border-line bg-well/40 text-sm font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => setLowStockOnly(e.target.checked)}
                className="accent-accent w-4 h-4"
              />
              Low-stock items only
            </label>
          </>
        ) : null}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 mb-6" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'stock'}
          onClick={() => setTab('stock')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
            tab === 'stock' ? 'bg-ink text-white' : 'bg-white border border-line hover:bg-well'
          }`}
        >
          <PackageCheck size={15} />
          Stock Balances
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'adjustments'}
          onClick={() => setTab('adjustments')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
            tab === 'adjustments' ? 'bg-ink text-white' : 'bg-white border border-line hover:bg-well'
          }`}
        >
          <SlidersHorizontal size={15} />
          Adjustment Requests
        </button>
      </div>

      {tab === 'stock' ? (
        <DataTable
          columns={stockColumns}
          data={items}
          rowKey={(r) => `${r.branchId}-${r.variantId}`}
          loading={loading}
          emptyTitle="No inventory records"
          emptyDescription="Select another branch or adjust your search filter."
        />
      ) : (
        <DataTable
          columns={adjustmentColumns}
          data={adjustments}
          rowKey={(a) => a.id}
          loading={loading}
          emptyTitle="No stock adjustment requests"
        />
      )}

      {/* Variant Ledger Drawer */}
      <Sheet
        open={Boolean(ledgerTarget)}
        onOpenChange={(open) => {
          if (!open) setLedgerTarget(null);
        }}
        title="Variant Ledger"
        description={ledgerTarget?.variant?.sku ?? ledgerTarget?.variantId}
      >
        <div className="p-6 space-y-3">
          {ledgerLoading ? (
            <p className="text-sm text-muted">Loading ledger entries...</p>
          ) : ledger.length === 0 ? (
            <p className="text-sm text-muted">No ledger entries recorded yet.</p>
          ) : (
            ledger.map((entry) => (
              <div key={entry.id} className="p-3.5 rounded-xl border border-line bg-white space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <StatusBadge label={entry.movementType} />
                  <span
                    className={`font-bold text-sm ${
                      entry.quantityDelta >= 0 ? 'text-success' : 'text-signal'
                    }`}
                  >
                    {entry.quantityDelta > 0 ? `+${entry.quantityDelta}` : entry.quantityDelta}
                  </span>
                </div>
                {entry.notes ? <p className="text-xs text-ink">{entry.notes}</p> : null}
                <p className="text-xs text-muted">
                  {new Date(entry.createdAt).toLocaleString()}
                  {entry.balanceAfter !== undefined ? ` · Balance: ${entry.balanceAfter}` : ''}
                </p>
              </div>
            ))
          )}
        </div>
      </Sheet>

      {/* Request Stock Adjustment Modal */}
      <Modal
        open={Boolean(adjustModal)}
        onOpenChange={(open) => {
          if (!open) setAdjustModal(null);
        }}
        title="Request Stock Adjustment"
        description={
          adjustModal
            ? `${adjustModal.variant?.product?.name ?? 'Variant'} (${adjustModal.variant?.sku ?? adjustModal.variantId})`
            : undefined
        }
      >
        <form onSubmit={submitAdjustment} className="space-y-4">
          <FormField
            label="Quantity Delta"
            htmlFor="adjust-delta"
            required
            hint="Use positive numbers to add stock, negative to deduct (e.g. -2 for damaged)."
          >
            <Input
              id="adjust-delta"
              type="number"
              required
              value={adjustDelta}
              onChange={(e) => setAdjustDelta(e.target.value)}
              placeholder="-2"
            />
          </FormField>
          <FormField label="Reason" htmlFor="adjust-reason" required>
            <Textarea
              id="adjust-reason"
              required
              value={adjustReason}
              onChange={(e) => setAdjustReason(e.target.value)}
              placeholder="Damaged during shelf restock"
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAdjustModal(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Submitting...' : 'Submit Request'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Reject Adjustment Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => {
          if (!open) setRejectTarget(null);
        }}
        title="Reject Adjustment Request"
      >
        <form onSubmit={submitRejectAdjustment} className="space-y-4">
          <FormField label="Rejection Reason" htmlFor="reject-adj-reason" required>
            <Textarea
              id="reject-adj-reason"
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Explain why this adjustment is rejected..."
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" disabled={saving}>
              {saving ? 'Rejecting...' : 'Reject Request'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
