import { t } from '../../../core/i18n/i18n';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { SpotifyApiError, SpotifyApiService } from '../../../core/spotify/spotify-api.service';
import { SpotifyAuthService } from '../../../core/spotify/spotify-auth.service';

interface SdkTrack {
  uri: string;
  name: string;
  artists: { name: string }[];
  album: { images: { url: string }[] };
}
interface SdkState {
  paused: boolean;
  position: number;
  duration: number;
  track_window: { current_track: SdkTrack | null };
}
interface SdkPlayer {
  connect(): Promise<boolean>;
  disconnect(): void;
  addListener(event: string, cb: (data: unknown) => void): boolean;
  removeListener(event: string): boolean;
  togglePlay(): Promise<void>;
  setVolume(v: number): Promise<void>;
  activateElement(): Promise<void>;
  nextTrack(): Promise<void>;
  previousTrack(): Promise<void>;
}
interface SdkNamespace {
  Player: new (opts: { name: string; getOAuthToken: (cb: (t: string) => void) => void; volume: number }) => SdkPlayer;
}
interface SdkWindow {
  Spotify?: SdkNamespace;
  onSpotifyWebPlaybackSDKReady?: () => void;
}

export interface NowPlaying { title: string; artist: string; cover: string | null }
export type PlayerStatus = 'idle' | 'loading' | 'ready' | 'unavailable';

const SDK_URL = 'https://sdk.scdn.co/spotify-player.js';
let sdkPromise: Promise<SdkNamespace> | null = null;

/** Carga el Web Playback SDK una sola vez por página. */
function loadSdk(): Promise<SdkNamespace> {
  const w = window as unknown as SdkWindow;
  if (w.Spotify) return Promise.resolve(w.Spotify);
  sdkPromise ??= new Promise<SdkNamespace>((resolve, reject) => {
    w.onSpotifyWebPlaybackSDKReady = () => (w.Spotify ? resolve(w.Spotify) : reject(new Error('sdk')));
    const s = document.createElement('script');
    s.src = SDK_URL;
    s.async = true;
    s.onerror = () => {
      sdkPromise = null;
      s.remove();
      reject(new Error('sdk'));
    };
    document.head.appendChild(s);
  });
  return sdkPromise;
}

/** Controla el Web Playback SDK. Singleton de la app: sigue sonando al navegar; se destruye al desconectar Spotify. */
@Injectable({ providedIn: 'root' })
export class SpotifyPlayer {
  private readonly auth = inject(SpotifyAuthService);
  private readonly api = inject(SpotifyApiService);

  private readonly _status = signal<PlayerStatus>('idle');
  private readonly _message = signal<string | null>(null);
  private readonly _track = signal<NowPlaying | null>(null);
  private readonly _paused = signal(true);
  /** Se incrementa en cada player_state_changed. */
  private readonly _tick = signal(0);

  readonly status = this._status.asReadonly();
  readonly message = this._message.asReadonly();
  readonly track = this._track.asReadonly();
  readonly paused = this._paused.asReadonly();
  readonly tick = this._tick.asReadonly();
  readonly ready = computed(() => this._status() === 'ready');
  /** Mensaje no fatal (p. ej. fallo al iniciar una reproducción). */
  readonly notice = signal<string | null>(null);

  private player?: SdkPlayer;
  private deviceId = '';
  private started = false;
  private disposed = false;
  private gen = 0;
  private posMs = 0;
  private posAt = 0;
  private durMs = 0;
  private isPaused = true;
  private seekTarget: number | null = null;
  private seekTimer: ReturnType<typeof setTimeout> | undefined;
  private volume = 0.6;

  constructor() {
    effect(() => {
      if (this.auth.connected()) untracked(() => void this.init(this.volume));
      else untracked(() => { if (this.started) this.destroy(); });
    });
  }

  /** Prepara el player si hay sesión y Premium. Idempotente: nunca crea dos players. */
  async init(volume: number): Promise<void> {
    if (this.started) return;
    this.started = true;
    this.disposed = false;
    const gen = ++this.gen;
    this.volume = volume;
    this._status.set('loading');
    try {
      const profile = await this.api.loadProfile();
      // Spotify puede no enviar `product`; en ese caso decide el SDK (evento account_error).
      if (profile.product && profile.product !== 'premium') return this.fail(t('La reproducción con Spotify en el tocadiscos requiere una cuenta Premium.', 'Spotify playback on the turntable requires a Premium account.'));
      const sdk = await loadSdk();
      if (gen !== this.gen) return;
      const player = new sdk.Player({
        name: 'Riffo Music Turntable',
        volume: this.volume,
        getOAuthToken: (cb) => {
          this.auth.getValidToken().then(cb, () => this.fail(t('La sesión de Spotify expiró. Conecta de nuevo.', 'The Spotify session expired. Please reconnect.')));
        },
      });
      this.player = player;
      this.on<{ device_id: string }>('ready', (d) => {
        this.deviceId = d.device_id;
        void this.transfer();
      });
      this.on('not_ready', () => this._status.set('loading'));
      this.on<SdkState | null>('player_state_changed', (s) => this.onState(s));
      this.on('initialization_error', () => this.fail(t('Tu navegador no admite la reproducción de Spotify (DRM).', 'Your browser doesn’t support Spotify playback (DRM).')));
      this.on('authentication_error', () => this.fail(t('Spotify rechazó la autenticación. Conecta de nuevo.', 'Spotify rejected the authentication. Please reconnect.')));
      this.on('account_error', () => this.fail(t('La reproducción con Spotify en el tocadiscos requiere una cuenta Premium.', 'Spotify playback on the turntable requires a Premium account.')));
      this.on<{ message?: string }>('playback_error', () => this.notice.set(t('No se pudo reproducir esta pista.', 'Couldn’t play this track.')));
      if (!(await player.connect())) this.fail(t('No se pudo conectar con el reproductor de Spotify.', 'Couldn’t connect to the Spotify player.'));
    } catch (e) {
      this.fail(e instanceof Error && e.message === 'sdk' ? t('No se pudo cargar el reproductor de Spotify.', 'Couldn’t load the Spotify player.') : (e instanceof Error ? e.message : t('Error de Spotify.', 'Spotify error.')));
    }
  }

  /** Debe llamarse dentro de un gesto del usuario (política de autoplay). */
  activate(): void {
    void this.player?.activateElement().catch(() => undefined);
  }

  togglePlay(): void {
    void this.player?.togglePlay().catch(() => this.notice.set(t('No se pudo cambiar el estado de reproducción.', 'Couldn’t change the playback state.')));
  }

  nextTrack(): void {
    void this.player?.nextTrack().catch(() => this.notice.set(t('No se pudo pasar a la pista siguiente.', 'Couldn’t skip to the next track.')));
  }

  previousTrack(): void {
    void this.player?.previousTrack().catch(() => this.notice.set(t('No se pudo volver a la pista anterior.', 'Couldn’t go back to the previous track.')));
  }

  hasTrack(): boolean {
    return this._track() !== null;
  }

  setVolume(v: number): void {
    this.volume = v;
    void this.player?.setVolume(v).catch(() => undefined);
  }

  async play(body: { context_uri: string } | { uris: string[] }): Promise<void> {
    if (!this.deviceId) return;
    this.notice.set(null);
    try {
      try {
        await this.api.put('/me/player/play', body, { device_id: this.deviceId });
      } catch (e) {
        if (!(e instanceof SpotifyApiError) || e.status !== 404) throw e;
        await this.transfer();
        await this.api.put('/me/player/play', body, { device_id: this.deviceId });
      }
    } catch (e) {
      this.notice.set(e instanceof Error ? e.message : t('No se pudo iniciar la reproducción.', 'Couldn’t start playback.'));
    }
  }

  /** Posición estimada (ms) sin consultar la red. */
  position(): number {
    const p = this.isPaused ? this.posMs : this.posMs + (performance.now() - this.posAt);
    return Math.max(0, Math.min(this.durMs || p, p));
  }
  duration(): number {
    return this.durMs;
  }

  /** Seek relativo corto con throttling (una petición cada 300 ms como máximo). */
  seekBy(deltaMs: number): void {
    if (!this.deviceId || !this.durMs) return;
    const base = this.seekTarget ?? this.position();
    const target = Math.max(0, Math.min(this.durMs - 500, base + deltaMs));
    this.seekTarget = target;
    this.posMs = target;
    this.posAt = performance.now();
    if (this.seekTimer) return;
    this.seekTimer = setTimeout(() => {
      this.seekTimer = undefined;
      const ms = this.seekTarget;
      this.seekTarget = null;
      if (ms === null) return;
      this.api
        .put('/me/player/seek', undefined, { position_ms: String(Math.round(ms)), device_id: this.deviceId })
        .catch(() => this.notice.set(t('No se pudo mover la posición de la pista.', 'Couldn’t seek in the track.')));
    }, 300);
  }

  destroy(): void {
    this.disposed = true;
    this.started = false;
    this.gen++;
    this.deviceId = '';
    this.posMs = 0;
    this.durMs = 0;
    this.isPaused = true;
    this._status.set('idle');
    this._message.set(null);
    this._track.set(null);
    this._paused.set(true);
    this._tick.update((n) => n + 1);
    clearTimeout(this.seekTimer);
    const p = this.player;
    if (p) {
      for (const ev of ['ready', 'not_ready', 'player_state_changed', 'initialization_error', 'authentication_error', 'account_error', 'playback_error']) {
        p.removeListener(ev);
      }
      p.disconnect();
    }
    this.player = undefined;
  }

  private on<T>(event: string, cb: (d: T) => void): void {
    this.player?.addListener(event, cb as (d: unknown) => void);
  }

  private fail(message: string): void {
    this._message.set(message);
    this._status.set('unavailable');
    this.player?.disconnect();
  }

  /** Spotify tarda un instante en registrar el dispositivo nuevo: un 404 inmediato es normal, se reintenta. */
  private async transfer(): Promise<void> {
    const delays = [0, 600, 1200, 2500];
    let last: unknown;
    for (const d of delays) {
      if (d) await new Promise((r) => setTimeout(r, d));
      if (this.disposed) return;
      try {
        await this.api.put('/me/player', { device_ids: [this.deviceId], play: false });
        if (!this.disposed) this._status.set('ready');
        return;
      } catch (e) {
        last = e;
        if (!(e instanceof SpotifyApiError) || e.status !== 404) break;
      }
    }
    this.fail(last instanceof Error ? last.message : t('No se pudo activar el reproductor.', 'Couldn’t activate the player.'));
  }

  private onState(s: SdkState | null): void {
    if (!s) {
      this._track.set(null);
      this.isPaused = true;
      this._paused.set(true);
    } else {
      const t = s.track_window.current_track;
      this._track.set(t ? { title: t.name, artist: t.artists.map((a) => a.name).join(', '), cover: t.album.images[0]?.url ?? null } : null);
      this.posMs = s.position;
      this.posAt = performance.now();
      this.durMs = s.duration;
      this.isPaused = s.paused;
      this._paused.set(s.paused);
    }
    this._tick.update((n) => n + 1);
  }
}
