import { t } from '../../../core/i18n/i18n';
/**
 * Datos abiertos de álbumes: MusicBrainz + Cover Art Archive.
 * Usa fetch (no HttpClient) para que el Bearer de la tienda nunca salga hacia terceros.
 * MusicBrainz admite como máximo 1 petición por segundo.
 */
const MB = 'https://musicbrainz.org/ws/2';
const CAA = 'https://coverartarchive.org/release-group';

export interface Album {
  id: string;
  title: string;
  artist: string;
  year: string;
  type: string;
}

interface ReleaseGroup {
  id: string;
  title: string;
  'primary-type'?: string;
  'first-release-date'?: string;
  'artist-credit'?: { name: string; joinphrase?: string }[];
}

interface Release {
  status?: string;
  media?: { tracks?: { title: string }[] }[];
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${MB}${path}`, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(t(`MusicBrainz respondió ${res.status}`, `MusicBrainz responded ${res.status}`));
  return res.json() as Promise<T>;
}

export async function searchAlbums(text: string): Promise<Album[]> {
  // Se quitan los operadores de Lucene para buscar el texto tal cual.
  const q = text.replace(/[+\-&|!(){}[\]^"~*?:\\/]/g, ' ').trim();
  if (!q) return [];
  const data = await getJson<{ 'release-groups': ReleaseGroup[] }>(
    `/release-group?query=${encodeURIComponent(q)}&limit=8&fmt=json`,
  );
  return data['release-groups'].map((g) => ({
    id: g.id,
    title: g.title,
    artist: (g['artist-credit'] ?? []).map((a) => a.name + (a.joinphrase ?? '')).join(''),
    year: g['first-release-date']?.slice(0, 4) ?? '',
    type: g['primary-type'] ?? '',
  }));
}

export async function getTracks(albumId: string): Promise<string[]> {
  const data = await getJson<{ releases: Release[] }>(
    `/release?release-group=${encodeURIComponent(albumId)}&inc=recordings&limit=10&fmt=json`,
  );
  const release = data.releases.find((r) => r.status === 'Official') ?? data.releases[0];
  return (release?.media ?? []).flatMap((m) => m.tracks ?? []).map((t) => t.title);
}

/** Portada a 500px, o null si el álbum no tiene o no se puede descargar. */
export async function getCover(albumId: string): Promise<File | null> {
  try {
    const res = await fetch(`${CAA}/${encodeURIComponent(albumId)}/front-500`);
    if (!res.ok) return null;
    const blob = await res.blob();
    return new File([blob], `portada-${albumId}.${blob.type === 'image/png' ? 'png' : 'jpg'}`, { type: blob.type });
  } catch {
    return null;
  }
}
