export type ReturnStatus = 'REQUESTED' | 'INSPECTED' | 'APPROVED' | 'REJECTED' | 'COMPLETED' | 'CANCELLED';

export interface ReturnRequest {
  id: string;
  businessId: string;
  branchId: string;
  orderId: string;
  orderNumber?: string;
  customerId: string;
  reason: string;
  status: ReturnStatus;
  note: string | null;
  createdAt: string;
  items: { id: string; orderItemId: string; quantity: number; condition: 'SELLABLE' | 'DAMAGED' | null; name?: string }[];
}
