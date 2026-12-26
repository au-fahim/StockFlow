'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { api } from '@/lib/api';
import { useDashboard } from '@/components/dashboard/DashboardContext';
import { PageHeader } from '@/components/ui/PageHeader';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button, FormField, Input, Select } from '@/components/ui/FormField';
import { notify } from '@/components/ui/notify';
import type { BranchItem } from './TeamBranchesManager';

interface ReportRow {
  branchId: string;
  branchName: string;
  branchCode: string;
  variantId: string;
  productName: string;
  sku: string;
  onHandQty: number;
  reservedQty: number;
  damagedQty: number;
  availableQty: number;
  isLowStock: boolean;
}

interface RawInventory {
  variantId: string;
  onHandQty: number;
  reservedQty: number;
  damagedQty: number;
  availableQty?: number;
  lowStockThreshold?: number;
  isLowStock?: boolean;
  variant?: {
    sku?: string;
    name?: string;
    product?: { name?: string };
  };
}

function escapeCsv(value: string | number) {
  const s = String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export default function InventoryReportsClient() {
  const { businessId, loading: authLoading } = useDashboard();
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [branchFilter, setBranchFilter] = useState('');
  const [search, setSearch] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(false);

  const loadReport = useCallback(async () => {
    if (!businessId) return;
    setLoading(true);
    try {
      const branchList = await api<BranchItem[]>(`/businesses/${businessId}/branches`);
      setBranches(branchList);

      const allRows = await Promise.all(
        branchList.map(async (b) => {
          const inv = await api<RawInventory[]>(
            `/businesses/${businessId}/branches/${b.id}/inventory?limit=100`,
          ).catch(() => []);
          return inv.map((item): ReportRow => {
            const available =
              item.availableQty ?? Math.max(0, item.onHandQty - item.reservedQty - item.damagedQty);
            const low = item.isLowStock ?? available <= (item.lowStockThreshold ?? 5);
            return {
              branchId: b.id,
              branchName: b.name,
              branchCode: b.code,
              variantId: item.variantId,
              productName: item.variant?.product?.name ?? item.variant?.name ?? 'Variant',
              sku: item.variant?.sku ?? item.variantId,
              onHandQty: item.onHandQty,
              reservedQty: item.reservedQty,
              damagedQty: item.damagedQty,
              availableQty: available,
              isLowStock: low,
            };
          });
        }),
      );
      setRows(allRows.flat());
    } catch (err) {
      notify.error('Failed to load inventory report', (err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadReport();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadReport]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (branchFilter && r.branchId !== branchFilter) return false;
      if (lowOnly && !r.isLowStock) return false;
      if (q && !r.productName.toLowerCase().includes(q) && !r.sku.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [rows, branchFilter, lowOnly, search]);

  const exportCsv = () => {
    const header = [
      'Branch Code',
      'Branch Name',
      'Product',
      'SKU',
      'On Hand',
      'Reserved',
      'Damaged',
      'Available',
      'Low Stock',
    ];
    const lines = [
      header.join(','),
      ...filtered.map((r) =>
        [
          escapeCsv(r.branchCode),
          escapeCsv(r.branchName),
          escapeCsv(r.productName),
          escapeCsv(r.sku),
          r.onHandQty,
          r.reservedQty,
          r.damagedQty,
          r.availableQty,
          r.isLowStock ? 'YES' : 'NO',
        ].join(','),
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `stockflow-inventory-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    notify.success('Inventory report exported to CSV');
  };

  if (authLoading) return <div className="p-8 text-sm text-muted">Loading workspace...</div>;
  if (!businessId) {
    return (
      <div className="bg-white rounded-2xl border border-line p-8 text-center">
        <p className="font-semibold text-ink">No active business workspace</p>
      </div>
    );
  }

  const columns: Column<ReportRow>[] = [
    {
      key: 'branch',
      header: 'Branch',
      render: (r) => (
        <div>
          <p className="font-medium text-ink">{r.branchName}</p>
          <p className="text-xs font-mono text-muted">{r.branchCode}</p>
        </div>
      ),
    },
    {
      key: 'product',
      header: 'Product / SKU',
      render: (r) => (
        <div>
          <p className="font-medium text-ink">{r.productName}</p>
          <p className="text-xs font-mono text-muted">{r.sku}</p>
        </div>
      ),
    },
    {
      key: 'onHand',
      header: 'On Hand',
      align: 'right',
      render: (r) => r.onHandQty,
    },
    {
      key: 'reserved',
      header: 'Reserved',
      align: 'right',
      render: (r) => r.reservedQty,
    },
    {
      key: 'available',
      header: 'Available',
      align: 'right',
      render: (r) => <span className="font-bold">{r.availableQty}</span>,
    },
    {
      key: 'status',
      header: 'Health',
      render: (r) => <StatusBadge label={r.isLowStock ? 'LOW_STOCK' : 'IN_STOCK'} />,
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Reports"
        title="Inventory Report & Low-Stock"
        description="Cross-branch stock health report with CSV export."
        actions={
          <>
            <Button variant="secondary" onClick={loadReport} disabled={loading}>
              <RefreshCw size={15} />
              Refresh
            </Button>
            <Button onClick={exportCsv} disabled={filtered.length === 0}>
              <Download size={15} />
              Export CSV ({filtered.length})
            </Button>
          </>
        }
      />

      <div className="bg-white p-4 rounded-2xl border border-line mb-6 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
        <FormField label="Branch" htmlFor="rep-branch">
          <Select id="rep-branch" value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)}>
            <option value="">All permitted branches</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.code})
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label="Search Product or SKU" htmlFor="rep-search">
          <Input
            id="rep-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter..."
          />
        </FormField>
        <label className="inline-flex items-center gap-2.5 h-10 px-3 rounded-xl border border-line bg-well/40 text-sm font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={lowOnly}
            onChange={(e) => setLowOnly(e.target.checked)}
            className="accent-accent w-4 h-4"
          />
          Show low-stock only
        </label>
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        rowKey={(r) => `${r.branchId}-${r.variantId}`}
        loading={loading}
        emptyTitle="No matching inventory rows"
      />
    </div>
  );
}
