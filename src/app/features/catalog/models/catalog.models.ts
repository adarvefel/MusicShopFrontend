export interface Category {
  id: string | number;
  name: string;
  slug: string;
}

export interface ProductImage {
  id: string | number;
  url: string;
  storageKey?: string;
  position: number;
}

export interface Product {
  id: string | number;
  name: string;
  description: string;
  price: number;
  finalPrice: number;
  discountPercent: number;
  discountStartsAt?: string | null;
  discountEndsAt?: string | null;
  stock: number;
  images: ProductImage[];
  /** Main image URL; may be empty (use placeholder). */
  imageUrl: string;
  category: Category;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** NOTE: the contract lists `sort` but not its allowed values; these are assumed. */
export type ProductSort = '' | 'price_asc' | 'price_desc' | 'name' | 'newest';

export interface ProductQuery {
  search?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  onSale?: boolean;
  sort?: ProductSort;
  page?: number;
  pageSize?: number;
}
