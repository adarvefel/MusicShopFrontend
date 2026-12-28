import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClient } from '../api/api-client';

export interface AlbumCover {
  title: string;
  artist: string;
  /** null si Spotify no tiene coincidencia; usa una foto de respaldo en ese caso. */
  imageUrl: string | null;
  spotifyUrl: string | null;
}

/** Arte de tapa oficial de álbumes, vía el backend (que llama a la API pública de Spotify). */
@Injectable({ providedIn: 'root' })
export class AlbumCoversService {
  private readonly api = inject(ApiClient);

  getCovers(albums: { title: string; artist: string }[]): Observable<{ covers: AlbumCover[] }> {
    return this.api.post<{ covers: AlbumCover[] }>('/spotify/album-covers', { albums });
  }
}
