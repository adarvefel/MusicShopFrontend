import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';

/** Endpoints that must not carry the Bearer nor trigger refresh-retry. /auth/me is NOT here. */
const PUBLIC_AUTH = /\/auth\/(login|register|refresh|logout)(\?|$)/;

const withToken = (req: HttpRequest<unknown>, token: string | null) =>
  token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

/**
 * Adds the Bearer token. On a 401 (non-/auth/ call) it calls /auth/refresh once —
 * concurrent requests share the same refresh — and retries the request a single time.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.apiUrl)) return next(req);

  const auth = inject(AuthService);
  const router = inject(Router);
  const isAuthCall = PUBLIC_AUTH.test(req.url);

  return next(withToken(req, isAuthCall ? null : auth.token())).pipe(
    catchError((err: unknown) => {
      if (!(err instanceof HttpErrorResponse) || err.status !== 401 || isAuthCall) {
        return throwError(() => err);
      }
      return auth.refresh().pipe(
        catchError((refreshErr: unknown) => {
          const wasLoggedIn = auth.isAuthenticated();
          auth.clearSession();
          if (wasLoggedIn) void router.navigate(['/login'], { queryParams: { returnUrl: router.url } });
          return throwError(() => refreshErr);
        }),
        switchMap((token) => next(withToken(req, token))),
      );
    }),
  );
};
