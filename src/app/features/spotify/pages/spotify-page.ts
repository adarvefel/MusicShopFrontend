import { t } from '../../../core/i18n/i18n';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ArtistGenresService } from '../../../core/spotify/artist-genres.service';
import { SpotifyApiError,SpotifyApiService } from '../../../core/spotify/spotify-api.service';
import { SpotifyAuthService } from '../../../core/spotify/spotify-auth.service';
import { Spinner } from '../../../shared/ui/spinner';
import { SpotifyPlayer } from '../../home/data-access/spotify-player';
import { AlbumCover, ShareCard } from '../components/share-card';
import { SpotifyShop } from '../components/spotify-shop';
import { TIME_RANGES, TimeRange, genreBreakdown, normalizeGenre, recommendCategories } from '../data-access/genre-map';
import { SpotifyArtist, SpotifyPlaylist, SpotifyProfile, SpotifyTrack } from '../models/spotify.models';

interface Section<T> {
  status: 'loading' | 'ready' | 'error';
  data: T[];
  error: string | null;
}
const loading = <T>(): Section<T> => ({ status: 'loading', data: [], error: null });

const BTN =
  'min-h-11 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover disabled:cursor-not-allowed disabled:opacity-50';

@Component({
  selector: 'app-spotify-page',
  imports: [RouterLink, Spinner, ShareCard, SpotifyShop],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="min-w-0">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h1 class="font-display text-3xl tracking-tight">{{ t('Tu música', 'Your music') }}</h1>
        @if (auth.connected()) {
          <button type="button" [class]="outlineBtn" (click)="disconnect()">{{ t('Desconectar Spotify', 'Disconnect Spotify') }}</button>
        } @else {
          <button type="button" [class]="btn" [disabled]="!auth.configured || connecting()" (click)="connect()">
            {{ connecting() ? t('Redirigiendo…', 'Redirecting…') : t('Conectar Spotify', 'Connect Spotify') }}
          </button>
        }
      </div>

      @if (!auth.configured) {
        <div role="alert" class="mt-6 rounded-2xl border border-amber-700 bg-amber-950/60 p-6 text-amber-100">
          <h2 class="text-lg font-semibold">{{ t('Falta configurar Spotify', 'Spotify needs to be set up') }}</h2>
          <p class="mt-1 text-sm">{{ t('Esta función necesita el Client ID de tu propia app de Spotify (no se usa Client Secret).', 'This feature needs the Client ID of your own Spotify app (no Client Secret is used).') }}</p>
          <ol class="mt-3 list-decimal space-y-1 pl-5 text-sm">
            <li>{{ t('Entra en', 'Go to') }} <a class="underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover" href="https://developer.spotify.com/dashboard" target="_blank" rel="noopener noreferrer">developer.spotify.com/dashboard</a> {{ t('y crea una app (marca Web API y Web Playback SDK).', 'and create an app (check Web API and Web Playback SDK).') }}</li>
            <li>{{ t('En Redirect URIs añade', 'In Redirect URIs add') }} <code class="rounded bg-black/40 px-1">http://127.0.0.1:4200/spotify/callback</code> {{ t('(Spotify no admite localhost).', '(Spotify does not allow localhost).') }}</li>
            <li>{{ t('En User Management añade tu correo de Spotify como usuario (modo desarrollo).', 'In User Management add your Spotify email as a user (development mode).') }}</li>
            <li>{{ t('Copia el Client ID en', 'Copy the Client ID into') }} <code class="rounded bg-black/40 px-1">spotifyClientId</code> {{ t('de', 'in') }} <code class="rounded bg-black/40 px-1">src/environments/environment.ts</code>.</li>
            <li>{{ t('Abre la tienda en', 'Open the store at') }} <code class="rounded bg-black/40 px-1">http://127.0.0.1:4200</code>.</li>
          </ol>
        </div>
      } @else if (!auth.connected()) {
        @if (auth.restoring()) {
          <app-spinner [label]="t('Restaurando sesión de Spotify…', 'Restoring Spotify session…')" />
        } @else {
          <div class="mt-6 rounded-2xl border border-zinc-700 bg-zinc-900 p-8 text-center">
            <h2 class="text-lg font-semibold text-zinc-100">{{ t('Conecta tu cuenta de Spotify', 'Connect your Spotify account') }}</h2>
            <p class="mx-auto mt-2 max-w-md text-sm text-zinc-300">{{ t('Verás tus playlists y artistas favoritos, recibirás recomendaciones de instrumentos y, con Premium, podrás reproducir tu música en el tocadiscos de la portada.', 'You will see your favorite playlists and artists, get instrument recommendations and, with Premium, play your music on the home page turntable.') }}</p>
            <p class="mx-auto mt-2 max-w-md text-xs text-zinc-400">{{ privacyNote }}</p>
            @if (connectError()) {
              <p role="alert" class="mt-3 text-sm text-red-300">{{ connectError() }}</p>
            }
          </div>
        }
      } @else {
        <div class="mt-6 space-y-10">
          <section aria-labelledby="sp-profile">
            <h2 id="sp-profile" class="sr-only">{{ t('Perfil', 'Profile') }}</h2>
            @switch (profile().status) {
              @case ('loading') { <app-spinner [label]="t('Cargando perfil…', 'Loading profile…')" /> }
              @case ('error') {
                <p role="alert" class="text-sm text-red-300">{{ profile().error }}</p>
                <button type="button" [class]="outlineBtn + ' mt-2'" (click)="retry()">{{ t('Reintentar', 'Retry') }}</button>
              }
              @default {
                @if (me(); as p) {
                  <div class="flex items-center gap-4 rounded-2xl border border-zinc-700 bg-zinc-900 p-4">
                    @if (p.images[0]; as img) {
                      <img [src]="img.url" alt="" width="64" height="64" class="size-16 rounded-full object-cover" />
                    } @else {
                      <span aria-hidden="true" class="grid size-16 place-items-center rounded-full bg-zinc-800 text-2xl">♪</span>
                    }
                    <div class="min-w-0">
                      <p class="truncate font-display text-xl text-zinc-50">{{ p.display_name || p.id }}</p>
                      @if (p.product) {
                        <p class="text-sm text-zinc-300">{{ t('Plan:', 'Plan:') }} <span class="font-semibold" [class]="p.product === 'premium' ? 'text-accent' : 'text-zinc-100'">{{ plan(p.product) }}</span></p>
                      }
                      @if (p.product && p.product !== 'premium') {
                        <p class="text-xs text-zinc-400">{{ t('La reproducción en el tocadiscos requiere Premium.', 'Playback on the turntable requires Premium.') }}</p>
                      }
                    </div>
                  </div>
                }
              }
            }
          </section>

          <div class="flex flex-wrap items-center gap-2" role="group" [attr.aria-label]="t('Período de escucha', 'Listening period')">
            <span class="mr-1 text-sm text-zinc-400">{{ t('Período:', 'Period:') }}</span>
            @for (r of ranges; track r.id) {
              <button
                type="button"
                (click)="range.set(r.id)"
                [attr.aria-pressed]="range() === r.id"
                class="min-h-11 rounded-full border px-4 py-1.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover"
                [class]="range() === r.id ? 'border-accent bg-accent text-black' : 'border-zinc-600 text-zinc-100 hover:border-accent hover:text-accent'"
              >{{ r.label }}</button>
            }
          </div>

          <section aria-labelledby="sp-genres" class="grid gap-6 lg:grid-cols-2">
            <div>
              <h2 id="sp-genres" class="font-display text-2xl">{{ t('Tus géneros', 'Your genres') }}</h2>
              <p class="mt-1 text-xs text-zinc-400">{{ privacyNote }}</p>
              <div role="status">
                @if (genreStatus() === 'searching') {
                  <p class="mt-2 text-sm text-zinc-300">{{ t('Buscando géneros…', 'Looking up genres…') }}</p>
                } @else if (genreStatus() === 'failed') {
                  <p class="mt-2 text-sm text-amber-200">{{ t('No pudimos completar la búsqueda de géneros', 'We couldn’t finish looking up genres') }}{{ genres().length ? t('; los resultados están incompletos', '; results are incomplete') : '' }}.</p>
                  <button type="button" [class]="outlineBtn + ' mt-2'" (click)="retryGenres()">{{ t('Buscar de nuevo', 'Search again') }}</button>
                }
              </div>
              @if (artists().status === 'loading') {
                <div class="mt-3 space-y-3" aria-busy="true" [attr.aria-label]="t('Analizando tus géneros', 'Analyzing your genres')">
                  @for (n of [1, 2, 3, 4, 5]; track n) { <div class="h-6 animate-pulse rounded bg-zinc-800 motion-reduce:animate-none"></div> }
                </div>
              } @else if (artists().status === 'error') {
                <p class="mt-2 text-sm text-red-300">{{ artists().error }}</p>
              } @else if (genres().length === 0) {
                @if (genreStatus() === 'idle') {
                  <p class="mt-2 text-sm text-zinc-300">{{ artists().data.length ? t('No encontramos el género de tus artistas.', "We couldn't find your artists' genres.") : t('Aún no hay suficientes datos de escucha.', 'Not enough listening data yet.') }}</p>
                }
              } @else {
                <ul class="mt-3 space-y-3 rounded-2xl border border-zinc-700 bg-zinc-900 p-4">
                  @for (g of genres(); track g.genre) {
                    <li>
                      <div class="flex items-baseline justify-between gap-3 text-sm">
                        <span class="truncate text-zinc-100">{{ g.genre }}</span>
                        <span class="tabular-nums text-zinc-300">{{ g.pct }}%</span>
                      </div>
                      <div class="mt-1 h-2.5 overflow-hidden rounded-full bg-zinc-800" aria-hidden="true">
                        <div class="h-full rounded-full bg-accent transition-[width] duration-700 motion-reduce:transition-none" [style.width.%]="g.rel * 100"></div>
                      </div>
                    </li>
                  }
                </ul>
              }
            </div>
            <app-share-card [pending]="cardPending()" [name]="me()?.display_name || t('Tu música', 'Your music')" [genres]="genres()" [artists]="artistNamesList()" [recos]="recos()" [tracks]="trackNamesList()" [rangeLabel]="rangeLabel()" [avatar]="me()?.images?.[0]?.url ?? null" [artistImages]="artistImagesList()" [covers]="coversList()" />
          </section>

          <section aria-labelledby="sp-reco">
            <h2 id="sp-reco" class="font-display text-2xl">{{ t('Recomendado para ti', 'Recommended for you') }}</h2>
            @if (artists().status === 'loading') {
              <app-spinner [label]="t('Analizando tus géneros…', 'Analyzing your genres…')" />
            } @else if (artists().status === 'error') {
              <p class="mt-2 text-sm text-red-300">{{ t('No podemos recomendarte instrumentos porque no se cargaron tus artistas.', 'We can’t recommend instruments because your artists didn’t load.') }}</p>
            } @else {
              <app-spotify-shop [recos]="recos()" [searching]="genreStatus() === 'searching'" [unavailable]="genreStatus() === 'failed'" />
            }
          </section>

          <section aria-labelledby="sp-artists">
            <h2 id="sp-artists" class="font-display text-2xl">{{ t('Tus artistas top', 'Your top artists') }}</h2>
            @switch (artists().status) {
              @case ('loading') {
                <ul class="mt-3 flex gap-3 overflow-hidden" aria-busy="true" [attr.aria-label]="t('Cargando artistas', 'Loading artists')">
                  @for (n of [1, 2, 3, 4, 5]; track n) { <li class="h-40 w-36 shrink-0 animate-pulse rounded-2xl bg-zinc-800 motion-reduce:animate-none"></li> }
                </ul>
              }
              @case ('error') {
                <p role="alert" class="mt-2 text-sm text-red-300">{{ artists().error }}</p>
                <button type="button" [class]="outlineBtn + ' mt-2'" (click)="retry()">{{ t('Reintentar', 'Retry') }}</button>
              }
              @default {
                @if (artists().data.length === 0) {
                  <p class="mt-2 text-sm text-zinc-300">{{ t('Aún no hay suficientes datos de escucha.', 'Not enough listening data yet.') }}</p>
                } @else {
                  <ul tabindex="0" aria-labelledby="sp-artists" class="-mx-4 mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-5">
                    @for (a of artists().data.slice(0, 10); track a.id) {
                      <li class="w-36 shrink-0 snap-start rounded-2xl border border-zinc-700 bg-zinc-900 p-3 text-center sm:w-auto">
                        @if (a.images[0]; as img) {
                          <img [src]="img.url" alt="" width="96" height="96" loading="lazy" class="mx-auto size-24 rounded-full object-cover" />
                        }
                        <p class="mt-2 truncate text-sm font-semibold text-zinc-50">{{ a.name }}</p>
                        <p class="line-clamp-2 text-xs text-zinc-300">{{ artistGenreLabel(a) }}</p>
                      </li>
                    }
                  </ul>
                }
              }
            }
          </section>

          <section aria-labelledby="sp-tracks">
            <h2 id="sp-tracks" class="font-display text-2xl">{{ t('Tus canciones top', 'Your top songs') }}</h2>
            @switch (tracks().status) {
              @case ('loading') {
                <ul class="mt-3 space-y-2" aria-busy="true" [attr.aria-label]="t('Cargando canciones', 'Loading songs')">
                  @for (n of [1, 2, 3, 4, 5]; track n) { <li class="h-14 animate-pulse rounded-xl bg-zinc-800 motion-reduce:animate-none"></li> }
                </ul>
              }
              @case ('error') {
                <p role="alert" class="mt-2 text-sm text-red-300">{{ tracks().error }}</p>
                <button type="button" [class]="outlineBtn + ' mt-2'" (click)="retry()">{{ t('Reintentar', 'Retry') }}</button>
              }
              @default {
                @if (tracks().data.length === 0) {
                  <p class="mt-2 text-sm text-zinc-300">{{ t('Aún no hay suficientes datos de escucha.', 'Not enough listening data yet.') }}</p>
                } @else {
                  @if (player.notice(); as n) { <p role="alert" class="mt-2 text-sm text-red-300">{{ n }}</p> }
                  @if (!player.ready() && me()?.product && me()?.product !== 'premium') {
                    <p class="mt-2 text-xs text-zinc-400">{{ t('Con Spotify Premium podrás reproducir estas canciones aquí.', 'With Spotify Premium you can play these songs here.') }}</p>
                  }
                  <ol class="mt-3 divide-y divide-zinc-800 rounded-2xl border border-zinc-700 bg-zinc-900">
                    @for (tr of tracks().data; track tr.id; let i = $index) {
                      <li class="flex items-center gap-3 p-3">
                        <span class="w-6 text-right text-sm text-zinc-400">{{ i + 1 }}</span>
                        @if (tr.album.images.at(-1); as img) {
                          <img [src]="img.url" alt="" width="40" height="40" loading="lazy" class="size-10 rounded object-cover" />
                        }
                        <div class="min-w-0 flex-1">
                          <p class="truncate text-sm font-semibold text-zinc-50">{{ tr.name }}</p>
                          <p class="truncate text-xs text-zinc-300">{{ artistNames(tr) }}</p>
                        </div>
                        @if (player.ready()) {
                          <button
                            type="button"
                            (click)="playTrack(tr)"
                            [attr.aria-label]="t('Reproducir ', 'Play ') + tr.name"
                            class="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-black hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover"
                          ><span aria-hidden="true">▶</span></button>
                        }
                      </li>
                    }
                  </ol>
                }
              }
            }
          </section>

          <section aria-labelledby="sp-lists">
            <h2 id="sp-lists" class="font-display text-2xl">{{ t('Tus playlists', 'Your playlists') }}</h2>
            @switch (playlists().status) {
              @case ('loading') { <app-spinner [label]="t('Cargando playlists…', 'Loading playlists…')" /> }
              @case ('error') {
                <p role="alert" class="mt-2 text-sm text-red-300">{{ playlists().error }}</p>
                <button type="button" [class]="outlineBtn + ' mt-2'" (click)="retry()">{{ t('Reintentar', 'Retry') }}</button>
              }
              @default {
                @if (playlists().data.length === 0) {
                  <p class="mt-2 text-sm text-zinc-300">{{ t('No tienes playlists todavía.', 'You don’t have any playlists yet.') }}</p>
                } @else {
                  <ul class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    @for (p of playlists().data; track p.id) {
                      <li class="flex items-center gap-3 rounded-2xl border border-zinc-700 bg-zinc-900 p-3">
                        @if (p.images?.[0]; as img) {
                          <img [src]="img.url" alt="" width="48" height="48" loading="lazy" class="size-12 rounded object-cover" />
                        } @else {
                          <span aria-hidden="true" class="grid size-12 place-items-center rounded bg-zinc-800">♪</span>
                        }
                        <div class="min-w-0">
                          <p class="truncate text-sm font-semibold text-zinc-50">{{ p.name }}</p>
                          @if (p.tracks?.total != null) { <p class="text-xs text-zinc-300">{{ p.tracks!.total }} {{ p.tracks!.total === 1 ? t('canción', 'song') : t('canciones', 'songs') }}</p> }
                        </div>
                      </li>
                    }
                  </ul>
                }
              }
            }
          </section>

          <p class="text-sm text-zinc-300">{{ t('Con Premium, elige tu música desde el', 'With Premium, pick your music from the') }} <a routerLink="/" class="text-accent underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover">{{ t('tocadiscos de la portada', 'home page turntable') }}</a>.</p>
        </div>
      }
    </section>
  `,
})
export class SpotifyPage {
  protected readonly t = t;
  protected readonly auth = inject(SpotifyAuthService);
  private readonly api = inject(SpotifyApiService);
  protected readonly player = inject(SpotifyPlayer);
  private readonly artistGenres = inject(ArtistGenresService);

  protected readonly btn = BTN;
  protected readonly outlineBtn =
    'min-h-11 rounded-lg border border-zinc-600 px-4 py-2 text-sm font-semibold text-zinc-100 hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover';

  protected readonly ranges = TIME_RANGES;
  protected readonly range = signal<TimeRange>('medium_term');
  protected readonly connecting = signal(false);
  protected readonly connectError = signal<string | null>(null);
  protected readonly profile = signal<Section<SpotifyProfile>>(loading());
  protected readonly playlists = signal<Section<SpotifyPlaylist>>(loading());
  protected readonly tracks = signal<Section<SpotifyTrack>>(loading());
  protected readonly artists = signal<Section<SpotifyArtist>>(loading());

  protected get privacyNote() {
    return t('Si Spotify no indica el género de un artista, enviamos su nombre a iTunes (Apple) para averiguarlo.', 'If Spotify doesn’t give an artist’s genre, we send their name to iTunes (Apple) to find it.');
  }
  protected readonly genreStatus = signal<'idle' | 'searching' | 'failed'>('idle');
  /** Artistas cuyo género todavía no se ha consultado. */
  private readonly pendingIds = signal<ReadonlySet<string>>(new Set());
  /** Cancela la búsqueda de géneros al cambiar de período, desconectar o salir de la página. */
  private genreRun = new AbortController();

  protected readonly me = computed<SpotifyProfile | null>(() => this.profile().data[0] ?? null);
  private readonly allGenres = computed(() => this.artists().data.flatMap((a) => a.genres ?? []));
  protected readonly recos = computed(() => {
    const list = recommendCategories(this.allGenres());
    // «Accesorios» es el último recurso: no se propone mientras quedan géneros por llegar.
    return this.genreStatus() === 'searching' && list[0]?.slug === 'accesorios' ? [] : list;
  });
  protected readonly cardPending = computed(
    () => this.artists().status === 'loading' || this.tracks().status === 'loading' || this.genreStatus() === 'searching',
  );
  protected readonly genres = computed(() => genreBreakdown(this.allGenres()));
  protected readonly artistNamesList = computed(() => this.artists().data.map((a) => a.name));
  protected readonly artistImagesList = computed(() => this.artists().data.map((a) => a.images?.[0]?.url ?? null));
  protected readonly trackNamesList = computed(() =>
    this.tracks().data.map((t) => `${t.name} — ${t.artists[0]?.name ?? ''}`.replace(/ — $/, '')),
  );
  /** Portadas sin repetir de tus canciones top, en su orden. */
  protected readonly coversList = computed(() => {
    const covers = new Map<string, AlbumCover>();
    for (const { album } of this.tracks().data) {
      const url = album.images[0]?.url;
      if (url && !covers.has(url)) covers.set(url, { url, thumb: album.images.at(-1)?.url ?? url, name: album.name });
    }
    return [...covers.values()];
  });
  protected readonly rangeLabel = computed(() => this.ranges.find((r) => r.id === this.range())?.label ?? '');

  /** Última petición lanzada por sección: las respuestas atrasadas se descartan. */
  private readonly requests = new Map<object, number>();

  constructor() {
    effect(() => {
      if (this.auth.connected()) untracked(() => this.loadAll());
    });
    effect(() => {
      const r = this.range();
      const connected = this.auth.connected();
      untracked(() => (connected ? this.loadTop(r) : this.cancelGenres()));
    });
    inject(DestroyRef).onDestroy(() => this.genreRun.abort());
  }

  protected async connect(): Promise<void> {
    this.connectError.set(null);
    this.connecting.set(true);
    try {
      await this.auth.connect();
    } catch (e) {
      this.connectError.set(e instanceof Error ? e.message : t('No se pudo iniciar la conexión.', 'Couldn’t start the connection.'));
      this.connecting.set(false);
    }
  }

  protected disconnect(): void {
    this.auth.disconnect();
  }

  protected plan(product: string): string {
    return product === 'premium' ? 'Premium' : product === 'free' || product === 'open' ? t('Gratuito', 'Free') : product;
  }

  protected artistGenreLabel(a: SpotifyArtist): string {
    if (a.genres?.length) return a.genres.slice(0, 2).map(normalizeGenre).join(', ');
    if (!this.pendingIds().has(a.id)) return t('Sin género', 'No genre');
    return this.genreStatus() === 'searching' ? t('Buscando géneros…', 'Looking up genres…') : t('Género no disponible', 'Genre unavailable');
  }

  protected retry(): void {
    this.loadAll();
    this.loadTop(this.range());
  }

  protected retryGenres(): void {
    void this.fillMissingGenres(this.restartGenres());
  }

  protected artistNames(t: SpotifyTrack): string {
    return t.artists.map((a) => a.name).join(', ');
  }

  private loadAll(): void {
    void this.fill(this.profile, async () => [await this.api.loadProfile()]);
    void this.fill(this.playlists, async () => (await this.api.playlists()).items.filter((p): p is SpotifyPlaylist => !!p));
  }

  private loadTop(r: TimeRange): void {
    void this.fill(this.tracks, async () => (await this.api.topTracks(r)).items);
    const run = this.restartGenres();
    void this.fill(this.artists, async () => (await this.api.topArtists(r)).items).then((applied) => {
      if (applied) void this.fillMissingGenres(run);
    });
  }

  private restartGenres(): AbortSignal {
    this.cancelGenres();
    return this.genreRun.signal;
  }

  private cancelGenres(): void {
    this.genreRun.abort();
    this.genreRun = new AbortController();
    this.genreStatus.set('idle');
    this.pendingIds.set(new Set());
  }

  /** Completa de uno en uno los géneros que Spotify no envió; la vista se actualiza a medida que llegan. */
  private async fillMissingGenres(run: AbortSignal): Promise<void> {
    if (run.aborted) return;
    const missing = this.artists().data.filter((a) => !a.genres?.length);
    if (missing.length === 0) return;
    this.pendingIds.set(new Set(missing.map((a) => a.id)));
    this.genreStatus.set('searching');
    for (const artist of missing) {
      let genres: string[];
      try {
        genres = await this.artistGenres.lookup(artist.name, run);
      } catch {
        // límite, tiempo agotado o sin red
        if (!run.aborted) this.genreStatus.set('failed');
        return;
      }
      if (run.aborted) return;
      this.artists.update((s) => ({ ...s, data: s.data.map((a) => (a.id === artist.id ? { ...a, genres } : a)) }));
      this.pendingIds.update((ids) => new Set([...ids].filter((id) => id !== artist.id)));
    }
    this.genreStatus.set('idle');
  }

  protected playTrack(t: SpotifyTrack): void {
    this.player.activate();
    void this.player.play({ uris: [t.uri] });
  }

  /** Devuelve true solo si la respuesta se aplicó con éxito. */
  private async fill<T>(target: ReturnType<typeof signal<Section<T>>>, fn: () => Promise<T[]>): Promise<boolean> {
    const id = (this.requests.get(target) ?? 0) + 1;
    this.requests.set(target, id);
    target.set(loading());
    try {
      const data = await fn();
      if (this.requests.get(target) !== id) return false; // respuesta de una pestaña anterior
      target.set({ status: 'ready', data, error: null });
      return true;
    } catch (e) {
      if (this.requests.get(target) !== id) return false;
      const msg = e instanceof SpotifyApiError ? e.message : t('No se pudo cargar esta sección.', 'Couldn’t load this section.');
      target.set({ status: 'error', data: [], error: msg });
      return false;
    }
  }
}
