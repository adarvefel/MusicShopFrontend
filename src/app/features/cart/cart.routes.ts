import { Routes } from '@angular/router';
import { authGuard } from '../../core/auth/auth.guard';

export const CART_ROUTES: Routes = [
  {
    path: '',
    title: 'Carrito · MusicShop',
    loadComponent: () => import('./pages/cart-page').then((m) => m.CartPage),
  },
  {
    path: 'checkout',
    title: 'Finalizar compra · MusicShop',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/checkout-page').then((m) => m.CheckoutPage),
  },
];
