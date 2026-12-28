import { t } from '../i18n/i18n';
import { HttpClient, HttpErrorResponse, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { codeChallengeS256, randomUrlSafe } from './pkce';

export const SPOTIFY_SCOPES =
  'streaming user-read-email user-read-private user-read-playback-state user-modify-playback-state playlist-read-private user-top-read';

const AUTHORIZE_URL = 'https://accounts.spotify.com/authorize';
const TOKEN_URL = 'https://accounts.spotify.com/api/token';
const K_REFRESH = 'spotify.refresh_token';
const K_VERIFIER = 'spotify.pkce_verifier';
const K_STATE = 'spotify.pkce_state';

interface TokenResponse {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
}

export class SpotifyAuthError extends Error {}

function store(key: string, value: string | null): void {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {
    /* almacenamiento no disponible */
  }
}
function load(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * Spotify Authorization Code + PKCE (sin Client Secret).
 * Access token solo en memoria; refresh token en sessionStorage.
 *
 * Spotify exige registrar el Redirect URI EXACTO en el dashboard y no admite "localhost":
 * registra http://127.0.0.1:4200/spotify/callback y abre la app en http://127.0.0.1:4200.
 */
@Injectable({ providedIn: 'root' })
export class SpotifyAuthService {
  private readonly http = inject(HttpClient);

  readonly clientId = (environment.spotifyClientId ?? '').trim();
  readonly configured = this.clientId.length > 0;
  readonly redirectUri = `${location.origin}/spotify/callback`;

  private readonly _token = signal<string | null>(null);
  private readonly _restoring = signal(false);
  readonly connected = computed(() => this._token() !== null);
  readonly restoring = this._restoring.asReadonly();

  private expiresAt = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private inflight: Promise<string> | null = null;

  constructor() {
    if (this.configured && load(K_REFRESH)) {
      this._restoring.set(true);
      this.refresh()
        .catch(() => undefined)
        .finally(() => this._restoring.set(false));
    }
  }

  /** Redirige a Spotify para autorizar. */
  async connect(): Promise<void> {
    if (!this.configured) throw new SpotifyAuthError(t('Falta configurar el Client ID de Spotify.', 'The Spotify Client ID is not set up.'));
    if (location.hostname === 'localhost') {
      // Spotify no admite "localhost" como Redirect URI: pasamos a 127.0.0.1 (el verifier PKCE vive por origen).
      location.replace(`${location.protocol}//127.0.0.1${location.port ? ':' + location.port : ''}${location.pathname}${location.search}`);
      return;
    }
    const verifier = randomUrlSafe(64);
    const state = randomUrlSafe(16);
    store(K_VERIFIER, verifier);
    store(K_STATE, state);
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: this.clientId,
      scope: SPOTIFY_SCOPES,
      redirect_uri: this.redirectUri,
      state,
      code_challenge_method: 'S256',
      code_challenge: await codeChallengeS256(verifier),
    });
    location.assign(`${AUTHORIZE_URL}?${params.toString()}`);
  }

  /** Procesa ?code&state (o ?error) del callback. Valida `state` antes de tocar la red. */
  async handleCallback(p: { code: string | null; state: string | null; error: string | null }): Promise<void> {
    const expectedState = load(K_STATE);
    const verifier = load(K_VERIFIER);
    store(K_STATE, null);
    store(K_VERIFIER, null);

    if (p.error) {
      throw new SpotifyAuthError(
        p.error === 'access_denied' ? t('Cancelaste la autorización de Spotify.', 'You cancelled the Spotify authorization.') : t(`Spotify devolvió un error: ${p.error}.`, `Spotify returned an error: ${p.error}.`),
      );
    }
    if (!p.state || !expectedState || p.state !== expectedState) {
      throw new SpotifyAuthError(t('La respuesta de Spotify no es válida (state no coincide). Vuelve a intentarlo.', 'Spotify’s response is not valid (state mismatch). Please try again.'));
    }
    if (!p.code || !verifier) {
      throw new SpotifyAuthError(t('Faltan datos de la autorización. Vuelve a intentarlo.', 'Authorization data is missing. Please try again.'));
    }
    await this.requestToken(
      new HttpParams()
        .set('grant_type', 'authorization_code')
        .set('code', p.code)
        .set('redirect_uri', this.redirectUri)
        .set('client_id', this.clientId)
        .set('code_verifier', verifier),
    );
  }

  /** Token vigente; refresca si está por expirar. */
  async getValidToken(): Promise<string> {
    const t = this._token();
    if (t && Date.now() < this.expiresAt - 30_000) return t;
    return this.refresh();
  }

  /** Fuerza refresco (p. ej. tras un 401). Las llamadas concurrentes comparten la petición. */
  refresh(): Promise<string> {
    if (this.inflight) return this.inflight;
    const rt = load(K_REFRESH);
    if (!rt) {
      this.disconnect();
      return Promise.reject(new SpotifyAuthError(t('Sesión de Spotify no disponible.', 'Spotify session unavailable.')));
    }
    this.inflight = this.requestToken(
      new HttpParams().set('grant_type', 'refresh_token').set('refresh_token', rt).set('client_id', this.clientId),
    )
      .catch((e: unknown) => {
        if (e instanceof SpotifyAuthError && e.message.includes('expir')) this.disconnect();
        throw e;
      })
      .finally(() => {
        this.inflight = null;
      });
    return this.inflight;
  }

  disconnect(): void {
    clearTimeout(this.timer);
    this._token.set(null);
    this.expiresAt = 0;
    store(K_REFRESH, null);
  }

  private async requestToken(body: HttpParams): Promise<string> {
    try {
      const res = await firstValueFrom(
        this.http.post<TokenResponse>(TOKEN_URL, body.toString(), {
          headers: new HttpHeaders({ 'Content-Type': 'application/x-www-form-urlencoded' }),
        }),
      );
      this._token.set(res.access_token);
      this.expiresAt = Date.now() + res.expires_in * 1000;
      if (res.refresh_token) store(K_REFRESH, res.refresh_token);
      clearTimeout(this.timer);
      this.timer = setTimeout(() => {
        this.refresh().catch(() => undefined);
      }, Math.max(5_000, (res.expires_in - 60) * 1000));
      return res.access_token;
    } catch (e) {
      if (e instanceof HttpErrorResponse) {
        if (e.status === 0) throw new SpotifyAuthError(t('No se pudo contactar con Spotify. Revisa tu conexión.', 'Couldn’t reach Spotify. Check your connection.'));
        if (e.status === 400 || e.status === 401) {
          throw new SpotifyAuthError(t('La autorización de Spotify expiró o fue rechazada. Conecta de nuevo.', 'Spotify authorization expired or was rejected. Please reconnect.'));
        }
        throw new SpotifyAuthError(t('Spotify no respondió correctamente. Inténtalo más tarde.', 'Spotify did not respond correctly. Try again later.'));
      }
      throw e;
    }
  }
}
