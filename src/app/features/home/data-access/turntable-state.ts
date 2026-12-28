import { Injectable, signal } from '@angular/core';
import { SpotifyPlaylist, SpotifyTrack } from '../../spotify/models/spotify.models';
import { NowPlaying } from './spotify-player';

export type TurntableTab = 'all' | 'pl' | 'tr' | 'demo';

/** Estado del tocadiscos que sobrevive a la navegación (singleton de la app). */
@Injectable({ providedIn: 'root' })
export class TurntableState {
  readonly selected = signal('');
  readonly focusKey = signal('');
  readonly tab = signal<TurntableTab>('all');
  readonly query = signal('');
  readonly rpm = signal(33);
  readonly volume = signal(60);
  readonly discIdx = signal(0);
  /** Progreso (0..1) del disco demo del sintetizador. */
  readonly demoProgress = signal(0);
  readonly spotifyTrack = signal<NowPlaying | null>(null);
  readonly playlists = signal<SpotifyPlaylist[]>([]);
  readonly tracks = signal<SpotifyTrack[]>([]);

  saveDemo(progress: number): void {
    this.demoProgress.set(Math.max(0, Math.min(1, progress)));
  }

  reset(): void {
    this.selected.set('');
    this.focusKey.set('');
    this.tab.set('all');
    this.query.set('');
    this.rpm.set(33);
    this.volume.set(60);
    this.discIdx.set(0);
    this.demoProgress.set(0);
    this.spotifyTrack.set(null);
    this.playlists.set([]);
    this.tracks.set([]);
  }
}
