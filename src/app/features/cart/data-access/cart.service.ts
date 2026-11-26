import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { EMPTY, Observable, catchError, finalize, switchMap, tap, throwError } from 'rxjs';
import { ApiClient } from '../../../core/api/api-client';
import { AuthService } from '../../../core/auth/auth.service';
import { Cart, CouponInfo } from '../models/cart.models';

/**
 * The cart lives on the server (/cart). Signals only cache the last server state;
 * every mutation replaces the cache with the cart the server returns.
 */
@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly api = inject(ApiClient);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  private readonly _cart = signal<Cart | null>(null);
  private readonly _loading = signal(false);

  readonly cart = this._cart.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly items = computed(() => this._cart()?.items ?? []);
  readonly count = computed(() => this.items().reduce((n, i) => n + i.quantity, 0));
  readonly isEmpty = computed(() => this.items().length === 0);

  constructor() {
    // Load on login / session restore; drop the cache on logout.
    effect(() => {
      if (this.auth.isAuthenticated()) this.load().subscribe({ error: () => undefined });
      else this._cart.set(null);
    });
  }

  load(): Observable<Cart> {
    this._loading.set(true);
    return this.api.get<Cart>('/cart').pipe(
      tap((c) => this._cart.set(c)),
      finalize(() => this._loading.set(false)),
    );
  }

  /** Adds a product; anonymous users are sent to login (the cart is per user). */
  add(productId: string | number, quantity = 1): Observable<Cart> {
    if (!this.auth.isAuthenticated()) {
      void this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
      return EMPTY;
    }
    return this.mutate(this.api.post<Cart>('/cart/items', { productId, quantity }));
  }

  setQuantity(productId: string | number, quantity: number): Observable<Cart> {
    return this.mutate(this.api.patch<Cart>(`/cart/items/${encodeURIComponent(String(productId))}`, { quantity }));
  }

  remove(productId: string | number): Observable<Cart> {
    return this.mutate(this.api.delete<Cart>(`/cart/items/${encodeURIComponent(String(productId))}`));
  }

  clear(): Observable<Cart> {
    return this.mutate(this.api.delete<Cart>('/cart'));
  }

  /** Validates the code first (GET /coupons/validate), then applies it. */
  applyCoupon(code: string): Observable<Cart> {
    const trimmed = code.trim();
    if (!trimmed) return throwError(() => new Error('Introduce un código de cupón.'));
    return this.api.get<CouponInfo>('/coupons/validate', { code: trimmed }).pipe(
      switchMap(() => this.mutate(this.api.post<Cart>('/cart/coupon', { code: trimmed }))),
    );
  }

  removeCoupon(): Observable<Cart> {
    return this.mutate(this.api.delete<Cart>('/cart/coupon'));
  }

  /** After an order is created the server empties the cart; refresh the cache. */
  refresh(): void {
    this.load().pipe(catchError(() => EMPTY)).subscribe();
  }

  private mutate(req: Observable<Cart | void>): Observable<Cart> {
    return (req as Observable<Cart>).pipe(
      switchMap((c) => (c && Array.isArray(c.items) ? [c] : this.load())),
      tap((c) => this._cart.set(c)),
    );
  }
}
