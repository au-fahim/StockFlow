'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, RefreshCw } from 'lucide-react';
import { api } from '@/lib/api';
import { useDashboard } from '@/components/dashboard/DashboardContext';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/FormField';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { notify } from '@/components/ui/notify';
import type { BranchItem } from './TeamBranchesManager';

interface OrderRow {
  id: string;
  orderNumber: string;
  source: 'ONLINE' | 'POS';
  status: string;
  totalAmount: number | string;
  branchId: string;
  branch?: { name: string };
  createdAt: string;
}

interface InventoryRow {
  variantId: string;
  branchId: string;
  onHandQty: number;
  reservedQty: number;
  damagedQty: number;
  availableQty?: number;
  lowStockThreshold?: number;
  isLowStock?: boolean;
}

export default function AdminOverviewClient() {
  const { businessId, role, isAdmin, loading: authLoading } = useDashboard();
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const loadData = useCallback(async () => {
    if (!businessId) return;
    setLoading(true);
    try {
      const [branchList, orderList] = await Promise.all([
        api<BranchItem[]>(`/businesses/${businessId}/branches`),
        api<OrderRow[]>(`/businesses/${businessId}/orders?limit=100`),
      ]);
      setBranches(branchList);
      setOrders(orderList);

      // Aggregate low-stock count across permitted branches
      const invLists = await Promise.all(
        branchList.slice(0, 10).map((b) =>
          api<InventoryRow[]>(
            `/businesses/${businessId}/branches/${b.id}/inventory?lowStockOnly=true&limit=100`,
          ).catch(() => []),
        ),
      );
      const totalLow = invLists.reduce((acc, rows) => acc + rows.length, 0);
      setLowStockCount(totalLow);
    } catch (err) {
      notify.error('Failed to load dashboard metrics', (err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  const metrics = useMemo(() => {
    const validOrders = orders.filter(
      (o) => !['REJECTED', 'CANCELLED', 'EXPIRED'].includes(o.status),
    );
    const totalRevenue = validOrders.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
    const pendingCount = orders.filter((o) => o.status === 'PENDING_BRANCH_CONFIRMATION').length;
    const onlineCount = orders.filter((o) => o.source === 'ONLINE').length;
    const posCount = orders.filter((o) => o.source === 'POS').length;

    const byBranch = branches.map((b) => {
      const branchOrders = validOrders.filter((o) => o.branchId === b.id);
      const revenue = branchOrders.reduce((s, o) => s + Number(o.totalAmount || 0), 0);
      return { id: b.id, name: b.name, code: b.code, count: branchOrders.length, revenue };
    });

    const maxBranchRevenue = Math.max(1, ...byBranch.map((b) => b.revenue));

    return { totalRevenue, pendingCount, onlineCount, posCount, byBranch, maxBranchRevenue };
  }, [orders, branches]);

  if (authLoading) return <div className="p-8 text-sm text-muted">Loading workspace...</div>;
  if (!businessId) {
    return (
      <div className="bg-white rounded-2xl border border-line p-8 text-center">
        <p className="font-semibold text-ink">No active business workspace</p>
        <p className="text-sm text-muted mt-1">
          Sign in with an Admin or Manager account to view business operations.
        </p>
      </div>
    );
  }

  const recentColumns: Column<OrderRow>[] = [
    {
      key: 'orderNumber',
      header: 'Order',
      render: (o) => <span className="font-mono font-semibold">{o.orderNumber}</span>,
    },
    {
      key: 'source',
      header: 'Channel',
      render: (o) => <StatusBadge label={o.source} />,
    },
    {
      key: 'status',
      header: 'Status',
      render: (o) => <StatusBadge label={o.status} />,
    },
    {
      key: 'total',
      header: 'Amount',
      align: 'right',
      render: (o) => <span className="font-semibold">৳{Number(o.totalAmount).toFixed(2)}</span>,
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow={isAdmin ? 'Admin Dashboard' : `Manager Dashboard (${role})`}
        title="Operations Overview"
        description={
          isAdmin
            ? 'Business-wide sales, branch performance, and fulfillment summary.'
            : 'Summary scoped to your assigned branches.'
        }
        actions={
          <Button variant="secondary" onClick={loadData} disabled={loading}>
            <RefreshCw size={15} />
            Refresh
          </Button>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="bg-white p-5 rounded-2xl border border-line">
          <p className="text-xs uppercase tracking-wider text-muted font-semibold">Revenue</p>
          <p className="text-3xl font-bold text-ink mt-2">
            ৳{metrics.totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p className="text-xs text-muted mt-1">{orders.length} recent orders</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-line">
          <p className="text-xs uppercase tracking-wider text-muted font-semibold">Pending Queue</p>
          <p className="text-3xl font-bold text-accent mt-2">{metrics.pendingCount}</p>
          <Link href="/dashboard/admin/orders" className="text-xs text-accent hover:underline inline-flex items-center gap-1 mt-1">
            Review orders <ArrowRight size={12} />
          </Link>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-line">
          <p className="text-xs uppercase tracking-wider text-muted font-semibold">Active Branches</p>
          <p className="text-3xl font-bold text-ink mt-2">
            {branches.filter((b) => b.status === 'ACTIVE').length}
          </p>
          <Link href="/dashboard/admin/users" className="text-xs text-accent hover:underline inline-flex items-center gap-1 mt-1">
            Manage branches <ArrowRight size={12} />
          </Link>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-line">
          <p className="text-xs uppercase tracking-wider text-muted font-semibold flex items-center gap-1.5">
            <AlertTriangle size={14} className="text-signal" />
            Low-Stock Alerts
          </p>
          <p className="text-3xl font-bold text-signal mt-2">{lowStockCount}</p>
          <Link href="/dashboard/admin/analytics" className="text-xs text-accent hover:underline inline-flex items-center gap-1 mt-1">
            View inventory report <ArrowRight size={12} />
          </Link>
        </div>
      </div>

      {/* Breakdown Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <div className="bg-white p-6 rounded-2xl border border-line">
          <h2 className="font-display text-xl mb-4">Branch Comparison</h2>
          {metrics.byBranch.length === 0 ? (
            <p className="text-sm text-muted">No branches available.</p>
          ) : (
            <div className="space-y-4">
              {metrics.byBranch.map((b) => {
                const pct = Math.round((b.revenue / metrics.maxBranchRevenue) * 100);
                return (
                  <div key={b.id}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="font-medium text-ink">
                        {b.name} <span className="text-xs text-muted">({b.count} orders)</span>
                      </span>
                      <span className="font-semibold">৳{b.revenue.toFixed(2)}</span>
                    </div>
                    <div className="w-full bg-well rounded-full h-2">
                      <div
                        className="bg-accent h-2 rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white p-6 rounded-2xl border border-line">
          <h2 className="font-display text-xl mb-4">Online vs POS Split</h2>
          <div className="space-y-4">
            {[
              { label: 'Online Storefront', count: metrics.onlineCount, color: 'bg-accent' },
              { label: 'In-Store POS', count: metrics.posCount, color: 'bg-ink' },
            ].map((row) => {
              const total = Math.max(1, orders.length);
              const pct = Math.round((row.count / total) * 100);
              return (
                <div key={row.label}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-medium text-ink">{row.label}</span>
                    <span className="font-semibold">
                      {row.count} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full bg-well rounded-full h-2.5">
                    <div
                      className={`${row.color} h-2.5 rounded-full transition-all`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Orders */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-display text-2xl">Recent Orders</h2>
        <Link href="/dashboard/admin/orders" className="text-sm font-semibold text-accent hover:underline">
          Open full queue &rarr;
        </Link>
      </div>
      <DataTable
        columns={recentColumns}
        data={orders.slice(0, 8)}
        rowKey={(o) => o.id}
        loading={loading}
        emptyTitle="No orders recorded yet"
      />
    </div>
  );
}
