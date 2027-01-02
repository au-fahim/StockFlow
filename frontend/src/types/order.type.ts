export type OrderStatus = 'PENDING_BRANCH_CONFIRMATION' | 'CONFIRMED' | 'PROCESSING' | 'READY_FOR_PICKUP' | 'OUT_FOR_DELIVERY' | 'COMPLETED' | 'REJECTED' | 'CANCELLED' | 'EXPIRED' | 'DELIVERY_FAILED';

/** An order as the customer who placed it sees it. */
export interface CustomerOrder {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  grandTotal: string;
  placedAt: string;
  returnStatus: string | null;
  canPay: boolean;
  canCancel: boolean;
  canReturn: boolean;
  items: { id: string; name: string; quantity: number; returnable: number }[];
}
