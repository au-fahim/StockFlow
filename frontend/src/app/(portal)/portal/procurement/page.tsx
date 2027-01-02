'use client';

import { useState } from 'react';
import GoodsReceipts from '@/components/portal/GoodsReceipts';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import PurchaseOrders from '@/components/portal/PurchaseOrders';
import PurchasingSetup from '@/components/portal/PurchasingSetup';
import ReceiveGoodsDialog from '@/components/portal/ReceiveGoodsDialog';
import type { GoodsReceipt } from '@/types/procurement.type';

export default function ProcurementPage() {
  const { membership } = usePortalAccess();
  const [receiving, setReceiving] = useState<GoodsReceipt | null>(null);

  return (
    <div className="mx-auto w-full max-w-[1440px]">
      <div className="mb-7">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--portal-green)]">Branch operations</p>
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--portal-ink)] sm:text-4xl">Procurement</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--portal-muted)]">Manage purchase orders and verify incoming goods before inventory is updated.</p>
      </div>
      {membership?.role === 'ADMIN' && <PurchasingSetup />}
      <PurchaseOrders onReceive={setReceiving} />
      <GoodsReceipts onReceive={setReceiving} />
      {receiving && <ReceiveGoodsDialog receipt={receiving} onClose={() => setReceiving(null)} />}
    </div>
  );
}
