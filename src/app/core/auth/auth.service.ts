import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, firstValueFrom, map, of, shareReplay, switchMap, tap } from 'rxjs';
import { ApiClient } from '../api/api-client';
import {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  User,
} from '../../features/auth/models/auth.models';

/**
 * Session state. The access token lives in memory only (never localStorage);
 * the refresh token is an httpOnly cookie managed by the browser.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiClient);
  private readonly router = inject(Router);

  private readonly _token = signal<string | null>(null);
  private readonly _user = signal<User | null>(null);
  private readonly _ready = signal(false);

  readonly token = this._token.asReadonly();
  readonly user = this._user.asReadonly();
  readonly ready = this._ready.asReadonly();
  readonly isAuthenticated = computed(() => this._token() !== null);
  readonly isAdmin = computed(() => this._user()?.role === 'ADMIN');

  /** Single shared in-flight refresh: concurrent 401s queue on the same call. */
  private refreshing$: Observable<string> | null = null;

  login(body: LoginRequest): Observable<AuthResponse> {
    return this.api.post<AuthResponse>('/auth/login', body).pipe(tap((r) => this.setSession(r)));
  }

  register(body: RegisterRequest): Observable<AuthResponse> {
    return this.api.post<AuthResponse>('/auth/register', body).pipe(tap((r) => this.setSession(r)));
  }

  /** Gets a new access token using the refresh cookie. Shared across concurrent callers. */
  refresh(): Observable<string> {
    this.refreshing$ ??= this.api.post<{ accessToken: string }>('/auth/refresh').pipe(
      map((r) => r.accessToken),
      tap((t) => this._token.set(t)),
      finalize(() => (this.refreshing$ = null)),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    return this.refreshing$;
  }

  me(): Observable<User> {
    return this.api.get<User>('/auth/me').pipe(tap((u) => this._user.set(u)));
  }

  /** Startup: restore the session from the refresh cookie without blocking first render. Never rejects; sets `ready`. */
  init(): void {
    void firstValueFrom(
      this.refresh().pipe(
        switchMap(() => this.me()),
        map(() => undefined),
        catchError(() => {
          this.clearSession();
          return of(undefined);
        }),
      ),
    ).finally(() => this._ready.set(true));
  }

  logout(redirect = true): void {
    this.api
      .post<void>('/auth/logout')
      .pipe(catchError(() => of(undefined)))
      .subscribe(() => {
        this.clearSession();
        if (redirect) void this.router.navigate(['/']);
      });
  }

  /** Local-only session wipe (used when refresh fails). */
  clearSession(): void {
    this._token.set(null);
    this._user.set(null);
  }

  private setSession(r: AuthResponse): void {
    this._token.set(r.accessToken);
    this._user.set(r.user);
  }
}
