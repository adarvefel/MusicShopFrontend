import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClient } from '../../../core/api/api-client';
import { Category, Paginated, Product, ProductQuery } from '../models/catalog.models';

@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly api = inject(ApiClient);

  getProducts(q: ProductQuery = {}): Observable<Paginated<Product>> {
    return this.api.get<Paginated<Product>>('/products', { ...q });
  }

  getProduct(id: string | number): Observable<Product> {
    return this.api.get<Product>(`/products/${encodeURIComponent(String(id))}`);
  }

  /** ADMIN */
  deleteProduct(id: string | number): Observable<void> {
    return this.api.delete<void>(`/products/${encodeURIComponent(String(id))}`);
  }

  /** El navegador revalida con ETag (el backend responde 304 si no cambió), así que nunca hay datos viejos. */
  getCategories(): Observable<Category[]> {
    return this.api.get<Category[]>('/categories');
  }
}
