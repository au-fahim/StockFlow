export interface PosProduct {
  productId: string;
  productName: string;
  sku: string;
  variantId: string;
  variantName: string;
  barcode: string | null;
  price: string;
  quantityAvailable: number;
  /** Not sent for a scanned barcode. */
  images?: { id: string; url: string; sortOrder: number }[];
}

export interface PosCartValidation {
  valid: boolean;
  items: { variantId: string; productName: string; sku: string; variantName: string; unitPrice: string; quantity: number; quantityAvailable: number; available: boolean; lineTotal: string }[];
  subtotal: string;
  discountTotal: string;
  grandTotal: string;
}

export interface PosSummary {
  date: string;
  branchId: string;
  completedSales: number;
  grossSales: string;
  payments: { method: string; status: string; _sum: { amount: string | null }; _count: { id: number } }[];
}

export interface PosProductFilters {
  page: number;
  limit: number;
  search?: string;
}
