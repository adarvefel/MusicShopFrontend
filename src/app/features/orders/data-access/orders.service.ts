import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClient } from '../../../core/api/api-client';
import { Order, OrderStatus } from '../models/order.models';

@Injectable({ providedIn: 'root' })
export class OrdersService {
  private readonly api = inject(ApiClient);

  /** Creates the order from the server-side cart. */
  create(shippingAddress?: string): Observable<Order> {
    return this.api.post<Order>('/orders', shippingAddress ? { shippingAddress } : {});
  }

  list(): Observable<Order[]> {
    return this.api.get<Order[]>('/orders');
  }

  get(id: string | number): Observable<Order> {
    return this.api.get<Order>(`/orders/${encodeURIComponent(String(id))}`);
  }

  cancel(id: string | number): Observable<Order> {
    return this.api.post<Order>(`/orders/${encodeURIComponent(String(id))}/cancel`);
  }

  // ADMIN
  adminList(): Observable<Order[]> {
    return this.api.get<Order[]>('/admin/orders');
  }

  adminSetStatus(id: string | number, status: OrderStatus): Observable<Order> {
    return this.api.patch<Order>(`/admin/orders/${encodeURIComponent(String(id))}/status`, { status });
  }
}
