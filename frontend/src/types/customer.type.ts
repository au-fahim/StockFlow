export interface Profile {
  id: string;
  name: string;
  email: string;
  phone: string | null;
}

export interface CustomerAddress {
  id: string;
  label: string | null;
  recipientName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  region: string | null;
  postalCode: string | null;
  isDefault: boolean;
}

export interface SavedCard {
  id: string;
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
}

export interface Wishlist {
  id: string;
  items: {
    id: string;
    variantId: string;
    variantName: string;
    product: { id: string; name: string; slug: string; sku: string; status: string; deletedAt: string | null };
  }[];
}
