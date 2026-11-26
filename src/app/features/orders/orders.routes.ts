import { Routes } from '@angular/router';

export const ORDERS_ROUTES: Routes = [
  {
    path: '',
    title: 'Mis pedidos · MusicShop',
    loadComponent: () => import('./pages/orders-page').then((m) => m.OrdersPage),
  },
  {
    path: ':id',
    title: 'Pedido · MusicShop',
    loadComponent: () => import('./pages/order-detail-page').then((m) => m.OrderDetailPage),
  },
];
