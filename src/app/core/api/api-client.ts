import { lang, t } from '../i18n/i18n';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export type QueryParams = Record<string, string | number | boolean | undefined | null>;

/** Error body shape from the contract: { error: { code, message } } */
export interface ApiErrorBody {
  error: { code: string; message: string };
}

/**
 * Thin typed wrapper over HttpClient, rooted at environment.apiUrl.
 * withCredentials is always on so the httpOnly refresh_token cookie is sent.
 */
@Injectable({ providedIn: 'root' })
export class ApiClient {
  private readonly http = inject(HttpClient);
  readonly baseUrl = environment.apiUrl;
  private readonly opts = { withCredentials: true };

  get<T>(path: string, query?: QueryParams): Observable<T> {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(query ?? {})) {
      if (v !== undefined && v !== null && v !== '' && v !== false) params = params.set(k, String(v));
    }
    return this.http.get<T>(`${this.baseUrl}${path}`, { ...this.opts, params });
  }

  post<T>(path: string, body: unknown = {}): Observable<T> {
    return this.http.post<T>(`${this.baseUrl}${path}`, body, this.opts);
  }

  patch<T>(path: string, body: unknown): Observable<T> {
    return this.http.patch<T>(`${this.baseUrl}${path}`, body, this.opts);
  }

  delete<T>(path: string): Observable<T> {
    return this.http.delete<T>(`${this.baseUrl}${path}`, this.opts);
  }
}

/** Extracts a human-readable message from any thrown value. */
export function errorMessage(err: unknown, fallback = t('Ha ocurrido un error inesperado.', 'Something unexpected went wrong.')): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return t('No se pudo conectar con el servidor. Inténtalo de nuevo.', 'Couldn’t reach the server. Please try again.');
    const body = err.error as Partial<ApiErrorBody> | null;
    // El backend responde en español: en inglés se usa el texto de la pantalla.
    return lang() === 'es' ? (body?.error?.message ?? fallback) : fallback;
  }
  return err instanceof Error ? err.message : fallback;
}
