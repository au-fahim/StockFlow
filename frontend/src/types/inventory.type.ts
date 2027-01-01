import type { Branch } from '@/types/business.type';
import type { Product, ProductVariant } from '@/types/product.type';

export interface StockBalance {
  /** Null until the branch has had stock of the variant. */
  id: string | null;
  branchId: string;
  variantId: string;
  quantityOnHand: number;
  quantityReserved: number;
  quantityDamaged: number;
  quantityAvailable: number;
  lowStockThreshold: number | null;
  isLowStock: boolean;
  updatedAt: string | null;
}

export interface InventoryRecord extends StockBalance {
  product: Pick<Product, 'id' | 'name' | 'sku'>;
  variant: Pick<ProductVariant, 'id' | 'variantName' | 'barcode'>;
}

export interface VariantAvailability {
  variantId: string;
  quantityAvailable: number;
  branches: (Pick<StockBalance, 'quantityOnHand' | 'quantityReserved' | 'quantityDamaged' | 'quantityAvailable'> & { branch: Pick<Branch, 'id' | 'name' | 'code'> })[];
}

export interface StockAdjustmentRequest {
  id: string;
  branchId: string;
  variantId: string;
  requestedById: string;
  requestedDelta: number;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  decisionReason: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export type MovementType = 'PURCHASE_RECEIPT' | 'POS_SALE' | 'ORDER_RESERVATION' | 'RESERVATION_RELEASE' | 'TRANSFER_DISPATCH' | 'TRANSFER_RECEIPT' | 'RETURN_RESTOCK' | 'STOCK_ADJUSTMENT';

export interface LedgerEntry {
  id: string;
  variantId: string;
  movementType: MovementType;
  quantityDelta: number;
  referenceType: string | null;
  referenceId: string | null;
  reason: string | null;
  createdAt: string;
}

export interface LedgerFilters {
  page: number;
  limit: number;
  variantId?: string;
  movementType?: string;
  from?: string;
  to?: string;
}

export interface AdjustmentFilters {
  page: number;
  limit: number;
  branchId?: string;
}
