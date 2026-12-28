import { inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { Observable, filter, map, take } from 'rxjs';
import { AuthService } from './auth.service';

/** Runs `check` once the startup session restore has finished. */
function whenReady(auth: AuthService, check: () => boolean | UrlTree): boolean | UrlTree | Observable<boolean | UrlTree> {
  if (auth.ready()) return check();
  return toObservable(auth.ready).pipe(
    filter(Boolean),
    take(1),
    map(() => check()),
  );
}

export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return whenReady(auth, () => (auth.isAuthenticated() ? true : router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } })));
};

/** Requires role ADMIN. */
export const adminGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return whenReady(auth, () => {
    if (!auth.isAuthenticated()) return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
    return auth.isAdmin() ? true : router.createUrlTree(['/']);
  });
};

/** Keeps logged-in users away from login/register. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return whenReady(auth, () => (auth.isAuthenticated() ? router.createUrlTree(['/']) : true));
};
