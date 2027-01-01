export type ReturnStatus = 'REQUESTED' | 'INSPECTED' | 'APPROVED' | 'REJECTED' | 'COMPLETED' | 'CANCELLED';

export type ItemCondition = 'SELLABLE' | 'DAMAGED';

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
  items: { id: string; orderItemId: string; quantity: number; condition: ItemCondition | null; name?: string }[];
}
