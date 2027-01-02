import type { Branch } from '@/types/business.type';

export interface Supplier {
  id: string;
  businessId: string;
  name: string;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  notes: string | null;
  status: 'ACTIVE' | 'INACTIVE';
}

interface PurchasedVariant {
  id: string;
  variantName: string;
  product: { id: string; name: string; sku: string };
}

export type PurchaseOrderStatus = 'DRAFT' | 'APPROVED' | 'PARTIALLY_RECEIVED' | 'RECEIVED' | 'CANCELLED';
export type GoodsReceiptStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'DISCREPANCY';

export interface PurchaseOrder {
  id: string;
  supplierId: string;
  destinationBranchId: string;
  status: PurchaseOrderStatus;
  notes: string | null;
  createdAt: string;
  supplier: Pick<Supplier, 'id' | 'name'>;
  destinationBranch: Pick<Branch, 'id' | 'name' | 'code'>;
  items: { id: string; variantId: string; quantity: number; unitCost: string; variant: PurchasedVariant }[];
  goodsReceipts: { id: string; status: GoodsReceiptStatus; createdAt: string }[];
}

export interface GoodsReceipt {
  id: string;
  purchaseOrderId: string;
  branchId: string;
  status: GoodsReceiptStatus;
  discrepancyReason: string | null;
  createdAt: string;
  purchaseOrder: { id: string; status: PurchaseOrderStatus; supplierId: string; destinationBranchId: string };
  branch: Pick<Branch, 'id' | 'name' | 'code'>;
  items: { id: string; variantId: string; expectedQty: number; receivedQty: number; acceptedQty: number; damagedQty: number; reason: string | null; variant: PurchasedVariant }[];
}

export interface PurchaseOrderFilters {
  page: number;
  limit: number;
  branchId?: string;
  supplierId?: string;
}

export interface GoodsReceiptFilters {
  page: number;
  limit: number;
  branchId?: string;
}
