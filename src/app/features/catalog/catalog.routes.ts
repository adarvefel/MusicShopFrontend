import { Routes } from '@angular/router';

export const CATALOG_ROUTES: Routes = [
  {
    path: '',
    title: 'Catálogo · MusicShop',
    loadComponent: () => import('./pages/catalog-page').then((m) => m.CatalogPage),
  },
  {
    path: 'products/:id',
    title: 'Producto · MusicShop',
    loadComponent: () => import('./pages/product-detail-page').then((m) => m.ProductDetailPage),
  },
];
