import { Injectable } from '@angular/core';

const CACHE_KEY = 'artist-genres';
const TIMEOUT_MS = 6000;
const EMPTY_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** Géneros encontrados, o la fecha en que no se encontró ninguno (caduca). */
type Entry = string[] | number;

/**
 * Respaldo para cuando Spotify no envía géneros: consulta el género principal en la
 * API pública de búsqueda de iTunes (solo se envía el nombre del artista).
 */
@Injectable({ providedIn: 'root' })
export class ArtistGenresService {
  private readonly cache: Record<string, Entry> = this.read();

  /** Devuelve [] si el artista no aparece. Lanza si iTunes no responde a tiempo o se cancela. */
  async lookup(name: string, signal?: AbortSignal): Promise<string[]> {
    signal?.throwIfAborted();
    const key = name.trim().toLowerCase();
    const cached = Object.hasOwn(this.cache, key) ? this.cache[key] : undefined;
    if (Array.isArray(cached)) return cached;
    if (cached !== undefined && Date.now() - cached < EMPTY_TTL_MS) return [];

    const params = new URLSearchParams({ term: name, entity: 'musicArtist', attribute: 'artistTerm', limit: '5' });
    const timeout = AbortSignal.timeout(TIMEOUT_MS);
    const res = await fetch(`https://itunes.apple.com/search?${params}`, {
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    if (!res.ok) throw new Error(`iTunes ${res.status}`);
    const body: { results: { artistName: string; primaryGenreName?: string }[] } = await res.json();

    // Solo coincidencia exacta de nombre, para no atribuir el género de otro artista.
    const match = body.results.find((r) => r.artistName.toLowerCase() === key && r.primaryGenreName);
    const genres = match?.primaryGenreName ? [match.primaryGenreName] : [];
    this.cache[key] = genres.length ? genres : Date.now();
    this.save();
    return genres;
  }

  /** Ignora lo que no tenga la forma esperada; los vacíos sin fecha se vuelven a consultar. */
  private read(): Record<string, Entry> {
    try {
      const raw: unknown = JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}');
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
      return Object.fromEntries(
        Object.entries(raw).filter(
          (e): e is [string, Entry] =>
            typeof e[1] === 'number' || (Array.isArray(e[1]) && e[1].length > 0 && e[1].every((g) => typeof g === 'string')),
        ),
      );
    } catch {
      return {};
    }
  }

  private save(): void {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(this.cache));
    } catch {
      // Sin almacenamiento disponible: la caché vive solo en memoria.
    }
  }
}
