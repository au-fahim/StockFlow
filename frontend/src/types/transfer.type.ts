export type StockTransferStatus = 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'DISPATCHED' | 'PARTIALLY_RECEIVED' | 'RECEIVED' | 'DISCREPANCY' | 'CANCELLED';

export interface StockTransferItem {
  id: string;
  transferId: string;
  variantId: string;
  requestedQty: number;
  approvedQty: number | null;
  dispatchedQty: number;
  receivedQty: number;
  acceptedQty: number;
  damagedQty: number;
}

export interface StockTransfer {
  id: string;
  sourceBranchId: string;
  destinationBranchId: string;
  requestedById: string;
  status: StockTransferStatus;
  reason: string | null;
  decisionReason: string | null;
  createdAt: string;
  items: StockTransferItem[];
  /** Only sent for a single transfer. */
  events?: { id: string; eventType: string; reason: string | null; createdAt: string }[];
}

export interface TransferFilters {
  page: number;
  limit: number;
  branchId?: string;
  status?: StockTransferStatus;
}
