'use client';

import { useState } from 'react';
import { Check, ReceiptText, RotateCcw, Truck, X, type LucideIcon } from 'lucide-react';
import ReasonDialog from '@/components/portal/ReasonDialog';
import { ReceiptDialog } from '@/components/portal/Receipt';
import { useMoveOrder } from '@/hook/business-order.hook';
import type { BusinessOrder } from '@/types/business-order.type';
import type { OrderStatus } from '@/types/order.type';

interface Step {
  status: OrderStatus;
  text: string;
  icon: LucideIcon;
  /** Title of the dialog that asks for the reason. Without it the step needs none. */
  asks?: string;
}

const complete: Step = { status: 'COMPLETED', text: 'Complete', icon: Check };

/** The moves that the server allows from the current status. */
const nextSteps = ({ orderStatus, fulfillmentType }: BusinessOrder): Step[] => {
  switch (orderStatus) {
    case 'PENDING_BRANCH_CONFIRMATION':
      return [{ status: 'CONFIRMED', text: 'Confirm', icon: Check }, { status: 'REJECTED', text: 'Reject', icon: X, asks: 'Reject order' }];
    case 'CONFIRMED':
      return [{ status: 'PROCESSING', text: 'Start processing', icon: RotateCcw }, { status: 'CANCELLED', text: 'Cancel', icon: X, asks: 'Cancel order' }];
    case 'PROCESSING':
      if (fulfillmentType === 'PICKUP') return [{ status: 'READY_FOR_PICKUP', text: 'Ready for pickup', icon: Check }];
      if (fulfillmentType === 'DELIVERY') return [{ status: 'OUT_FOR_DELIVERY', text: 'Out for delivery', icon: Truck }];
      return [complete];
    case 'READY_FOR_PICKUP':
      return [complete];
    case 'OUT_FOR_DELIVERY':
      return [complete, { status: 'DELIVERY_FAILED', text: 'Delivery failed', icon: X, asks: 'Record delivery failure' }];
    default:
      return [];
  }
};

const buttonClass = 'inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-semibold text-[var(--portal-ink)] disabled:opacity-50';

/** What the branch can do with an order now. */
export default function OrderActions({ order }: { order: BusinessOrder }) {
  const move = useMoveOrder(order);
  const [asking, setAsking] = useState<Step | null>(null);
  const [showReceipt, setShowReceipt] = useState(false);
  const steps = nextSteps(order);
  const completed = order.orderStatus === 'COMPLETED';

  return (
    <div className="flex flex-wrap gap-1.5">
      {!steps.length && !completed && <span className="text-xs text-[var(--portal-muted)]">No actions</span>}
      {steps.map((step) => (
        <button key={step.status} type="button" disabled={move.isPending} onClick={() => (step.asks ? setAsking(step) : move.mutate({ status: step.status }))} className={buttonClass}>
          <step.icon size={13} aria-hidden="true" />{step.text}
        </button>
      ))}
      {completed && <button type="button" onClick={() => setShowReceipt(true)} className={buttonClass}><ReceiptText size={13} aria-hidden="true" />Open receipt</button>}
      {asking?.asks && (
        <ReasonDialog
          title={asking.asks}
          description={<>Order {order.orderNumber}. This reason will be recorded in order history.</>}
          size="max-w-md"
          action={asking.asks}
          dismiss="Go back"
          busy={move.isPending}
          onClose={() => setAsking(null)}
          onSubmit={(reason) => move.mutate({ status: asking.status, reason }, { onSuccess: () => setAsking(null) })}
        />
      )}
      {showReceipt && <ReceiptDialog orderId={order.id} orderNumber={order.orderNumber} onClose={() => setShowReceipt(false)} />}
    </div>
  );
}
