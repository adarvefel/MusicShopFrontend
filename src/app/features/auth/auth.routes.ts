import { t } from '../../core/i18n/i18n';
import { ResolveFn, Routes, UrlMatcher, UrlSegment } from '@angular/router';
import { guestGuard } from '../../core/auth/auth.guard';

/** /login y /register comparten ruta (y por tanto componente): el cambio es una transición, no una recarga. */
export const authMatcher: UrlMatcher = (segments: UrlSegment[]) => {
  const first = segments[0]?.path;
  if (segments.length === 1 && (first === 'login' || first === 'register')) {
    return { consumed: segments, posParams: { mode: segments[0] } };
  }
  return null;
};

const authTitle: ResolveFn<string> = (route) =>
  route.paramMap.get('mode') === 'register' ? t('Crear cuenta · Riffo Music', 'Create account · Riffo Music') : t('Entrar · Riffo Music', 'Log in · Riffo Music');

export const AUTH_ROUTES: Routes = [
  {
    matcher: authMatcher,
    title: authTitle,
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/auth-page').then((m) => m.AuthPage),
  },
];
