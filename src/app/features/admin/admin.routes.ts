import { Routes } from '@angular/router';

/** Mounted under /admin behind adminGuard (role ADMIN). */
export const ADMIN_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'orders' },
  {
    path: 'orders',
    title: 'Admin · Pedidos',
    loadComponent: () => import('./pages/admin-orders-page').then((m) => m.AdminOrdersPage),
  },
  {
    path: 'products',
    title: 'Admin · Productos',
    loadComponent: () => import('./pages/admin-products-page').then((m) => m.AdminProductsPage),
  },
];
