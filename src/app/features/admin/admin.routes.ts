import { t } from '../../core/i18n/i18n';
import { Routes } from '@angular/router';

/** Mounted under /admin behind adminGuard (role ADMIN). */
export const ADMIN_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'dashboard',
    title: () => t('Admin · Panel', 'Admin · Dashboard'),
    loadComponent: () => import('./pages/admin-dashboard-page').then((m) => m.AdminDashboardPage),
  },
  {
    path: 'orders',
    title: () => t('Admin · Pedidos', 'Admin · Orders'),
    loadComponent: () => import('./pages/admin-orders-page').then((m) => m.AdminOrdersPage),
  },
  {
    path: 'products',
    title: () => t('Admin · Productos', 'Admin · Products'),
    loadComponent: () => import('./pages/admin-products-page').then((m) => m.AdminProductsPage),
  },
  {
    path: 'categories',
    title: () => t('Admin · Categorías', 'Admin · Categories'),
    loadComponent: () => import('./pages/admin-categories-page').then((m) => m.AdminCategoriesPage),
  },
  {
    path: 'products/new',
    title: () => t('Admin · Nuevo producto', 'Admin · New product'),
    loadComponent: () => import('./pages/admin-product-form-page').then((m) => m.AdminProductFormPage),
  },
  {
    path: 'products/:id',
    title: () => t('Admin · Editar producto', 'Admin · Edit product'),
    loadComponent: () => import('./pages/admin-product-form-page').then((m) => m.AdminProductFormPage),
  },
];
