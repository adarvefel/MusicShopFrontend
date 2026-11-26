import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';
import { authInterceptor } from './auth.interceptor';

const API = environment.apiUrl;

describe('authInterceptor + AuthService', () => {
  let http: HttpClient;
  let ctrl: HttpTestingController;
  let auth: AuthService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'login', children: [] }]), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => ctrl.verify());

  const login = () => {
    auth.login({ email: 'a@b.c', password: 'x' }).subscribe();
    ctrl.expectOne(`${API}/auth/login`).flush({ user: { id: 1, name: 'A', email: 'a@b.c', role: 'ADMIN' }, accessToken: 'T1' });
  };

  it('sends credentials and stores session in memory after login', () => {
    auth.login({ email: 'a@b.c', password: 'x' }).subscribe();
    const req = ctrl.expectOne(`${API}/auth/login`);
    expect(req.request.withCredentials).toBe(true);
    req.flush({ user: { id: 1, name: 'A', email: 'a@b.c', role: 'ADMIN' }, accessToken: 'T1' });
    expect(auth.isAuthenticated()).toBe(true);
    expect(auth.isAdmin()).toBe(true);
  });

  it('adds the Bearer header', () => {
    login();
    http.get(`${API}/cart`).subscribe();
    const req = ctrl.expectOne(`${API}/cart`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer T1');
    req.flush({});
  });

  it('sends Bearer on /auth/me and retries it after a refresh', () => {
    login();
    auth.me().subscribe();
    const first = ctrl.expectOne(`${API}/auth/me`);
    expect(first.request.headers.get('Authorization')).toBe('Bearer T1');
    first.flush({}, { status: 401, statusText: 'Unauthorized' });
    ctrl.expectOne(`${API}/auth/refresh`).flush({ accessToken: 'T2' });
    const retry = ctrl.expectOne(`${API}/auth/me`);
    expect(retry.request.headers.get('Authorization')).toBe('Bearer T2');
    retry.flush({ id: 1, name: 'A', email: 'a@b.c', role: 'ADMIN' });
  });

  it('refreshes once for concurrent 401s and retries both', () => {
    login();
    const results: unknown[] = [];
    http.get(`${API}/a`).subscribe((r) => results.push(r));
    http.get(`${API}/b`).subscribe((r) => results.push(r));
    ctrl.expectOne(`${API}/a`).flush({}, { status: 401, statusText: 'Unauthorized' });
    ctrl.expectOne(`${API}/b`).flush({}, { status: 401, statusText: 'Unauthorized' });

    const refresh = ctrl.expectOne(`${API}/auth/refresh`); // exactly one
    refresh.flush({ accessToken: 'T2' });

    const a = ctrl.expectOne(`${API}/a`);
    const b = ctrl.expectOne(`${API}/b`);
    expect(a.request.headers.get('Authorization')).toBe('Bearer T2');
    a.flush('A');
    b.flush('B');
    expect(results).toEqual(['A', 'B']);
  });

  it('clears the session when refresh fails', () => {
    login();
    let failed = false;
    http.get(`${API}/a`).subscribe({ error: () => (failed = true) });
    ctrl.expectOne(`${API}/a`).flush({}, { status: 401, statusText: 'Unauthorized' });
    ctrl.expectOne(`${API}/auth/refresh`).flush({ error: { code: 'INVALID_REFRESH', message: 'x' } }, { status: 401, statusText: 'Unauthorized' });
    expect(failed).toBe(true);
    expect(auth.isAuthenticated()).toBe(false);
  });
});
