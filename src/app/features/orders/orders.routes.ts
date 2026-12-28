import { t } from '../../core/i18n/i18n';
import { Routes } from '@angular/router';

export const ORDERS_ROUTES: Routes = [
  {
    path: '',
    title: () => t('Mis pedidos · Riffo Music', 'My orders · Riffo Music'),
    loadComponent: () => import('./pages/orders-page').then((m) => m.OrdersPage),
  },
  {
    path: ':id',
    title: () => t('Pedido · Riffo Music', 'Order · Riffo Music'),
    loadComponent: () => import('./pages/order-detail-page').then((m) => m.OrderDetailPage),
  },
];
