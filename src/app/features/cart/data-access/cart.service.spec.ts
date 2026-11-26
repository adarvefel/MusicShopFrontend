import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/auth/auth.service';
import { Cart } from '../models/cart.models';
import { CartService } from './cart.service';

const API = environment.apiUrl;
const cart: Cart = {
  id: 1,
  items: [{ productId: 7, name: 'Guitar', imageUrl: '', quantity: 2, unitPrice: 100, finalUnitPrice: 90 }],
  subtotal: 200,
  discountTotal: 20,
  total: 180,
};

describe('CartService (server cache)', () => {
  let svc: CartService;
  let ctrl: HttpTestingController;
  let auth: AuthService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: 'login', children: [] }]), provideHttpClient(), provideHttpClientTesting()] });
    ctrl = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    svc = TestBed.inject(CartService);
  });

  it('caches the cart returned by the server on mutation', () => {
    svc.setQuantity(7, 2).subscribe();
    const req = ctrl.expectOne(`${API}/cart/items/7`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ quantity: 2 });
    req.flush(cart);
    expect(svc.count()).toBe(2);
    expect(svc.cart()?.total).toBe(180);
  });

  it('validates the coupon before applying it', () => {
    svc.applyCoupon(' SAVE10 ').subscribe();
    ctrl.expectOne((r) => r.url === `${API}/coupons/validate` && r.params.get('code') === 'SAVE10').flush({ code: 'SAVE10', type: 'PERCENT', value: 10 });
    const apply = ctrl.expectOne(`${API}/cart/coupon`);
    expect(apply.request.body).toEqual({ code: 'SAVE10' });
    apply.flush({ ...cart, couponCode: 'SAVE10' });
    expect(svc.cart()?.couponCode).toBe('SAVE10');
  });

  it('does not apply an invalid coupon', () => {
    let err = false;
    svc.applyCoupon('BAD').subscribe({ error: () => (err = true) });
    ctrl.expectOne((r) => r.url === `${API}/coupons/validate`).flush({ error: { code: 'COUPON_INVALID', message: 'x' } }, { status: 400, statusText: 'Bad Request' });
    expect(err).toBe(true);
    ctrl.expectNone(`${API}/cart/coupon`);
  });

  it('sends anonymous users to login instead of calling the API', () => {
    expect(auth.isAuthenticated()).toBe(false);
    svc.add(7).subscribe();
    ctrl.expectNone(`${API}/cart/items`);
  });
});
