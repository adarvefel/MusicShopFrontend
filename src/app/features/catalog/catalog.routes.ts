import { t } from '../../core/i18n/i18n';
import { Routes } from '@angular/router';

export const CATALOG_ROUTES: Routes = [
  {
    path: 'catalog',
    title: () => t('Catálogo · Riffo Music', 'Catalog · Riffo Music'),
    loadComponent: () => import('./pages/catalog-page').then((m) => m.CatalogPage),
  },
  {
    path: 'products/:id',
    title: () => t('Producto · Riffo Music', 'Product · Riffo Music'),
    loadComponent: () => import('./pages/product-detail-page').then((m) => m.ProductDetailPage),
  },
];
