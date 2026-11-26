import { Routes } from '@angular/router';
import { guestGuard } from '../../core/auth/auth.guard';

export const AUTH_ROUTES: Routes = [
  {
    path: 'login',
    title: 'Entrar · MusicShop',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/login-page').then((m) => m.LoginPage),
  },
  {
    path: 'register',
    title: 'Crear cuenta · MusicShop',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/register-page').then((m) => m.RegisterPage),
  },
];
