import { t } from '../../core/i18n/i18n';
import { Routes } from '@angular/router';
import { authGuard } from '../../core/auth/auth.guard';

export const CART_ROUTES: Routes = [
  {
    path: '',
    title: () => t('Carrito · Riffo Music', 'Cart · Riffo Music'),
    loadComponent: () => import('./pages/cart-page').then((m) => m.CartPage),
  },
  {
    path: 'checkout',
    title: () => t('Finalizar compra · Riffo Music', 'Checkout · Riffo Music'),
    canActivate: [authGuard],
    loadComponent: () => import('./pages/checkout-page').then((m) => m.CheckoutPage),
  },
];
