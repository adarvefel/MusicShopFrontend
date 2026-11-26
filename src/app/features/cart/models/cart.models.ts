export interface CartItem {
  productId: string | number;
  name: string;
  imageUrl: string;
  quantity: number;
  unitPrice: number;
  finalUnitPrice: number;
}

/** Server-owned cart; all prices are computed by the backend. */
export interface Cart {
  id: string | number;
  items: CartItem[];
  subtotal: number;
  discountTotal: number;
  couponCode?: string | null;
  total: number;
}

export interface CouponInfo {
  code: string;
  type: 'PERCENT' | 'FIXED';
  value: number;
  minSubtotal?: number;
}
