import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { codeChallengeS256, randomUrlSafe } from './pkce';
import { SpotifyAuthService } from './spotify-auth.service';

const B64URL = /^[A-Za-z0-9_-]+$/;

describe('PKCE', () => {
  it('genera un verifier base64url de 43-128 caracteres', () => {
    const v = randomUrlSafe(64);
    expect(v).toMatch(B64URL);
    expect(v.length).toBeGreaterThanOrEqual(43);
    expect(v.length).toBeLessThanOrEqual(128);
    expect(randomUrlSafe(64)).not.toBe(v);
  });

  it('calcula el challenge S256 (vector de RFC 7636)', async () => {
    const c = await codeChallengeS256('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk');
    expect(c).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
    expect(c).toMatch(B64URL);
  });
});

describe('SpotifyAuthService.handleCallback', () => {
  let auth: SpotifyAuthService;
  let ctrl: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    auth = TestBed.inject(SpotifyAuthService);
    ctrl = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    auth.disconnect();
    sessionStorage.clear();
  });

  it('rechaza un state distinto sin llamar a la red', async () => {
    sessionStorage.setItem('spotify.pkce_state', 'abc');
    sessionStorage.setItem('spotify.pkce_verifier', 'ver');
    await expect(auth.handleCallback({ code: 'c', state: 'otro', error: null })).rejects.toThrow(/state/);
    ctrl.expectNone('https://accounts.spotify.com/api/token');
    expect(auth.connected()).toBe(false);
  });

  it('rechaza si no hay state guardado', async () => {
    await expect(auth.handleCallback({ code: 'c', state: 'abc', error: null })).rejects.toThrow(/state/);
  });

  it('con state válido canjea el código y guarda el refresh token en sessionStorage', async () => {
    sessionStorage.setItem('spotify.pkce_state', 'abc');
    sessionStorage.setItem('spotify.pkce_verifier', 'ver');
    const p = auth.handleCallback({ code: 'c', state: 'abc', error: null });
    const req = ctrl.expectOne('https://accounts.spotify.com/api/token');
    expect(req.request.body).toContain('code_verifier=ver');
    expect(req.request.body).toContain('grant_type=authorization_code');
    req.flush({ access_token: 'AT', expires_in: 3600, refresh_token: 'RT' });
    await p;
    expect(auth.connected()).toBe(true);
    expect(sessionStorage.getItem('spotify.refresh_token')).toBe('RT');
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.getItem('spotify.pkce_state')).toBeNull();
  });
});
