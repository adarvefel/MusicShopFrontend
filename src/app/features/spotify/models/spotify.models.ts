export interface SpotifyImage { url: string; width: number | null; height: number | null }
export interface SpotifyProfile {
  id: string;
  display_name: string | null;
  email?: string;
  product?: string; // 'premium' | 'free' | 'open'
  images: SpotifyImage[];
}
export interface SpotifyPlaylist { id: string; name: string; uri: string; images: SpotifyImage[] | null; tracks?: { total: number } }
export interface SpotifyArtist { id: string; name: string; genres?: string[]; images: SpotifyImage[] }
export interface SpotifyTrack {
  id: string;
  name: string;
  uri: string;
  artists: { name: string }[];
  album: { name: string; images: SpotifyImage[] };
}
export interface SpotifyPage<T> { items: T[]; total: number }
