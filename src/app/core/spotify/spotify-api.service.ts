import { t } from '../i18n/i18n';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { SpotifyAuthService } from './spotify-auth.service';
import {
  SpotifyArtist,
  SpotifyPage,
  SpotifyPlaylist,
  SpotifyProfile,
  SpotifyTrack,
} from '../../features/spotify/models/spotify.models';

import type { TimeRange } from '../../features/spotify/data-access/genre-map';

const BASE = 'https://api.spotify.com/v1';
/** Errores de servidor de Spotify que suelen ser pasajeros: se reintentan los GET. */
const TRANSIENT = new Set([502, 503, 504]);
const MAX_SERVER_RETRIES = 2;

export class SpotifyApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

function toError(e: unknown): SpotifyApiError {
  if (e instanceof SpotifyApiError) return e;
  if (e instanceof HttpErrorResponse) {
    switch (e.status) {
      case 0: return new SpotifyApiError(t('No se pudo contactar con Spotify. Revisa tu conexión.', 'Couldn’t reach Spotify. Check your connection.'), 0);
      case 401: return new SpotifyApiError(t('Tu sesión de Spotify expiró. Conecta de nuevo.', 'Your Spotify session expired. Please reconnect.'), 401);
      case 403: return new SpotifyApiError(t('Spotify denegó el acceso. En modo desarrollo, tu correo debe estar añadido como usuario de la app.', 'Spotify denied access. In development mode, your email must be added as an app user.'), 403);
      case 404: return new SpotifyApiError(t('No hay un dispositivo de Spotify activo.', 'There is no active Spotify device.'), 404);
      case 429: return new SpotifyApiError('Demasiadas peticiones a Spotify. Espera unos segundos.', 429);
      default: {
        const detail = (e.error as { error?: { message?: string } } | null)?.error?.message;
        return new SpotifyApiError(t(`Spotify no respondió correctamente (${e.status}${detail ? ': ' + detail : ''}). Inténtalo más tarde.`, `Spotify did not respond correctly (${e.status}${detail ? ': ' + detail : ''}). Try again later.`), e.status);
      }
    }
  }
  return new SpotifyApiError(e instanceof Error ? e.message : t('Error desconocido de Spotify.', 'Unknown Spotify error.'), -1);
}

/**
 * Cliente HTTP exclusivo de api.spotify.com. Gestiona su propio Bearer y reintento tras 401;
 * el interceptor de la tienda solo actúa sobre environment.apiUrl.
 */
@Injectable({ providedIn: 'root' })
export class SpotifyApiService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(SpotifyAuthService);

  private readonly _profile = signal<SpotifyProfile | null>(null);
  readonly profile = this._profile.asReadonly();

  async loadProfile(): Promise<SpotifyProfile> {
    const p = await this.get<SpotifyProfile>('/me');
    this._profile.set(p);
    return p;
  }

  playlists(): Promise<SpotifyPage<SpotifyPlaylist>> {
    return this.get('/me/playlists', { limit: '30' });
  }
  topTracks(range: TimeRange = 'medium_term'): Promise<SpotifyPage<SpotifyTrack>> {
    return this.get('/me/top/tracks', { limit: '20', time_range: range });
  }
  topArtists(range: TimeRange = 'medium_term'): Promise<SpotifyPage<SpotifyArtist>> {
    return this.get('/me/top/artists', { limit: '20', time_range: range });
  }

  async searchArtists(q: string): Promise<SpotifyArtist[]> {
    const r = await this.get<{ artists: SpotifyPage<SpotifyArtist> }>('/search', { q, type: 'artist', limit: '6' });
    return r.artists.items;
  }

  /** Álbumes de cualquier artista, con su portada (para el fondo de la tarjeta). */
  async searchAlbums(q: string): Promise<{ url: string; thumb: string; label: string }[]> {
    type Item = { name: string; artists?: { name: string }[]; images?: { url: string }[] };
    const r = await this.get<{ albums: SpotifyPage<Item> }>('/search', { q, type: 'album', limit: '10' });
    return r.albums.items.flatMap((a) =>
      a?.images?.[0] ? [{ url: a.images[0].url, thumb: a.images.at(-1)!.url, label: a.name + (a.artists?.[0] ? ' · ' + a.artists[0].name : '') }] : [],
    );
  }

  /** Artistas y álbumes con imagen, para elegir la del vinilo de la tarjeta. */
  async searchImages(q: string): Promise<{ url: string; thumb: string; label: string }[]> {
    type Item = { name: string; images?: { url: string }[] };
    const r = await this.get<{ artists: SpotifyPage<Item>; albums: SpotifyPage<Item> }>('/search', { q, type: 'artist,album', limit: '4' });
    const toImages = (items: (Item | null)[], kind: string) =>
      items.flatMap((i) => (i?.images?.[0] ? [{ url: i.images[0].url, thumb: i.images.at(-1)!.url, label: kind + ' ' + i.name }] : []));
    return [...toImages(r.albums.items, 'Portada de'), ...toImages(r.artists.items, 'Foto de')];
  }

  get<T>(path: string, params?: Record<string, string>): Promise<T> {
    return this.request<T>('GET', path, undefined, params);
  }
  async put(path: string, body?: unknown, params?: Record<string, string>): Promise<void> {
    await this.request<unknown>('PUT', path, body ?? {}, params);
  }

  private async request<T>(
    method: 'GET' | 'PUT',
    path: string,
    body: unknown,
    params?: Record<string, string>,
    retry = true,
    attempt = 0,
  ): Promise<T> {
    try {
      const token = await this.auth.getValidToken();
      return await firstValueFrom(
        this.http.request<T>(method, BASE + path, { body, params, headers: { Authorization: `Bearer ${token}` } }),
      );
    } catch (e) {
      if (retry && e instanceof HttpErrorResponse && e.status === 401) {
        try {
          await this.auth.refresh();
        } catch {
          throw new SpotifyApiError(t('Tu sesión de Spotify expiró. Conecta de nuevo.', 'Your Spotify session expired. Please reconnect.'), 401);
        }
        return this.request<T>(method, path, body, params, false);
      }
      if (method === 'GET' && attempt < MAX_SERVER_RETRIES && e instanceof HttpErrorResponse && TRANSIENT.has(e.status)) {
        await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
        return this.request<T>(method, path, body, params, retry, attempt + 1);
      }
      throw toError(e);
    }
  }
}
