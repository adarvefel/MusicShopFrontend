import { t } from '../../core/i18n/i18n';
import { Routes } from '@angular/router';

export const HOME_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: () => t('Riffo Music | Tienda de instrumentos y música', 'Riffo Music | Instruments and music store'),
    loadComponent: () => import('./pages/home-page').then((m) => m.HomePage),
  },
];
