import { lang, t } from '../../../core/i18n/i18n';
import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { SpotifyApiService } from '../../../core/spotify/spotify-api.service';
import { GenreShare, Recommendation } from '../data-access/genre-map';
import { SpotifyArtist } from '../models/spotify.models';

type ThemeId = 'esmeralda' | 'atardecer' | 'neon' | 'medianoche' | 'rosa';
type BgMode = 'theme' | 'album' | 'artist' | 'upload';
type Format = 'post' | 'story';
export interface AlbumCover { url: string; thumb: string; name: string }

const THEMES: { id: ThemeId; label: string; stops: [string, string, string]; accent: string }[] = [
  { id: 'esmeralda', get label() { return t('Esmeralda', 'Emerald'); }, stops: ['#064e3b', '#18181b', '#000000'], accent: '#1db954' },
  { id: 'atardecer', get label() { return t('Atardecer', 'Sunset'); }, stops: ['#7c2d12', '#3b0764', '#09090b'], accent: '#fb923c' },
  { id: 'neon', get label() { return t('Neón', 'Neon'); }, stops: ['#4c1d95', '#0f172a', '#000000'], accent: '#22d3ee' },
  { id: 'medianoche', get label() { return t('Medianoche', 'Midnight'); }, stops: ['#1e3a8a', '#0f172a', '#020617'], accent: '#60a5fa' },
  { id: 'rosa', get label() { return t('Rosa', 'Pink'); }, stops: ['#831843', '#27272a', '#000000'], accent: '#f472b6' },
];

const W = 1080;
const LOGO_URL = 'brand/riffo-nombre.svg'; // solo el nombre, sin el cuadro con la R
const personalities = (): Record<string, string> => ({
  guitarras: t('Alma rockera', 'Rocker soul'),
  teclados: t('Mente sintética', 'Synth mind'),
  bateria: t('Pulso urbano', 'Urban pulse'),
});

/**
 * Tarjeta de perfil musical personalizable. La vista previa ES el canvas que se descarga (lo que ves es lo que sale).
 * Las imágenes remotas se piden con CORS (Spotify lo permite) para poder exportar el PNG.
 */
@Component({
  selector: 'app-share-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid gap-6 lg:grid-cols-[minmax(0,26rem)_1fr]">
      <div>
        <canvas
          #cv
          [attr.width]="W"
          [attr.height]="height()"
          role="img"
          [attr.aria-label]="t('Tarjeta de perfil musical de ', 'Music profile card of ') + name()"
          class="h-auto w-full rounded-3xl border border-zinc-700 bg-zinc-900"
        ></canvas>
        <div class="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" (click)="download()" [disabled]="pending()" class="disabled:opacity-50 min-h-11 rounded-full bg-accent px-6 py-2.5 text-sm font-semibold text-black hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover">
            {{ t('Descargar (PNG)', 'Download (PNG)') }}
          </button>
          <button type="button" (click)="share()" [disabled]="pending()" class="disabled:opacity-50 min-h-11 rounded-full border border-zinc-500 px-6 py-2.5 text-sm font-semibold text-zinc-100 hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
            {{ t('Compartir', 'Share') }}
          </button>
          <span role="status" class="text-sm text-zinc-300">{{ pending() ? t('Completando tu tarjeta…', 'Finishing your card…') : status() }}</span>
        </div>
      </div>

      <div class="space-y-5 rounded-2xl border border-zinc-700 bg-zinc-900 p-4 text-sm">
        <h3 class="font-display text-lg text-zinc-50">{{ t('Personaliza tu tarjeta', 'Customize your card') }}</h3>

        <fieldset>
          <legend class="mb-2 text-xs uppercase tracking-wide text-zinc-400">{{ t('Fondo', 'Background') }}</legend>
          <div class="flex flex-wrap gap-2">
            @for (m of bgModes; track m.id) {
              <button type="button" (click)="bgMode.set(m.id)" [attr.aria-pressed]="bgMode() === m.id" [class]="chip(bgMode() === m.id)">{{ m.label }}</button>
            }
          </div>

          @if (bgMode() === 'theme') {
            <div class="mt-3 flex flex-wrap gap-2">
              @for (th of themes; track th.id) {
                <button
                  type="button"
                  (click)="pickTheme(th.id)"
                  [attr.aria-pressed]="theme() === th.id"
                  [attr.aria-label]="t('Tema ', 'Theme ') + th.label"
                  class="size-11 rounded-full border-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  [class]="theme() === th.id ? 'border-white' : 'border-transparent'"
                  [style.background]="'linear-gradient(135deg,' + th.stops[0] + ',' + th.accent + ')'"
                ></button>
              }
            </div>
            <label class="mt-3 inline-flex items-center gap-3">
              <input type="color" [value]="bgColor()" (input)="onBgColor($event)" class="size-9 cursor-pointer rounded border border-zinc-600 bg-transparent" />
              <span class="text-zinc-300">{{ t('Color de fondo', 'Background color') }}</span>
            </label>
          } @else if (bgMode() === 'album') {
            <label class="mt-3 block">
              <span class="text-zinc-300">{{ t('Busca cualquier álbum', 'Search any album') }}</span>
              <input
                type="search"
                [value]="albumQuery()"
                (input)="onAlbumSearch($event)"
                [placeholder]="t('Ej: Un Verano Sin Ti, Nevermind…', 'E.g. Un Verano Sin Ti, Nevermind…')"
                class="mt-1 block min-h-11 w-full rounded-lg border border-zinc-600 bg-zinc-800 px-3 text-zinc-100 placeholder:text-zinc-400"
              />
            </label>
            @if (albumStatus()) {
              <p role="status" class="mt-2 text-zinc-300">{{ albumStatus() }}</p>
            }
            @if (albumResults().length > 0) {
              <div class="mt-3 flex flex-wrap gap-2" role="group" [attr.aria-label]="t('Resultados de la búsqueda', 'Search results')">
                @for (c of albumResults(); track c.url) {
                  <button
                    type="button"
                    (click)="pickAlbum(c)"
                    [attr.aria-pressed]="bgCover() === c.url"
                    [attr.aria-label]="c.label"
                    [title]="c.label"
                    class="size-12 overflow-hidden rounded-lg border-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    [class]="bgCover() === c.url ? 'border-white' : 'border-transparent'"
                  ><img [src]="c.thumb" crossorigin="anonymous" alt="" width="44" height="44" loading="lazy" class="size-full object-cover" /></button>
                }
              </div>
            }
            @if (covers().length > 0) {
              <p class="mt-3 text-zinc-300">{{ t('O elige una de tus canciones top:', 'Or pick one of your top songs:') }}</p>
              <div class="mt-3 flex flex-wrap gap-2" role="group" [attr.aria-label]="t('Portada de fondo', 'Background cover')">
                @for (c of covers(); track c.url) {
                  <button
                    type="button"
                    (click)="bgCoverChoice.set(c.url)"
                    [attr.aria-pressed]="bgCover() === c.url"
                    [attr.aria-label]="t('Portada de ', 'Cover of ') + c.name"
                    [title]="c.name"
                    class="size-12 overflow-hidden rounded-lg border-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    [class]="bgCover() === c.url ? 'border-white' : 'border-transparent'"
                  ><img [src]="c.thumb" crossorigin="anonymous" alt="" width="44" height="44" loading="lazy" class="size-full object-cover" /></button>
                }
              </div>
            } @else {
              <p class="mt-2 text-zinc-300">{{ t('Aún no hay portadas de tus canciones top.', 'No covers from your top songs yet.') }}</p>
            }
          } @else if (bgMode() === 'artist') {
            <label class="mt-3 block">
              <span class="text-zinc-300">{{ t('Busca cualquier artista', 'Search any artist') }}</span>
              <input
                type="search"
                [value]="query()"
                (input)="onSearch($event)"
                [placeholder]="t('Ej: Bad Bunny, Metallica…', 'E.g. Bad Bunny, Metallica…')"
                class="mt-1 block min-h-11 w-full rounded-lg border border-zinc-600 bg-zinc-800 px-3 text-zinc-100 placeholder:text-zinc-400"
              />
            </label>
            @if (searching()) {
              <p class="mt-2 text-zinc-300">{{ t(t('Buscando…', 'Searching…'), 'Searching…') }}</p>
            } @else if (searchError()) {
              <p role="alert" class="mt-2 text-red-300">{{ searchError() }}</p>
            }
            @if (!searching() && !searchError() && query().trim().length >= 2 && results().length === 0) {
              <p role="status" class="mt-2 text-zinc-300">{{ t('No encontramos artistas con ese nombre.', 'We couldn’t find artists with that name.') }}</p>
            }
            @if (results().length > 0) {
              <ul class="mt-2 grid gap-2 sm:grid-cols-2">
                @for (a of results(); track a.id) {
                  <li>
                    <button type="button" (click)="pickArtist(a)" [attr.aria-pressed]="artistName() === a.name" [class]="chip(artistName() === a.name) + ' flex w-full items-center gap-2 text-left'">
                      @if (a.images[0]; as im) {
                        <img [src]="im.url" alt="" width="28" height="28" class="size-7 rounded-full object-cover" />
                      }
                      <span class="truncate">{{ a.name }}</span>
                    </button>
                  </li>
                }
              </ul>
            }
            @if (artists().length > 0) {
              <p class="mt-3 text-zinc-300">{{ t('O elige uno de tus top:', 'Or pick one of your top artists:') }}</p>
              <div class="mt-1 flex flex-wrap gap-2">
                @for (a of artists(); track $index) {
                  <button type="button" (click)="pickTop($index)" [attr.aria-pressed]="artistName() === a" [class]="chip(artistName() === a)">{{ a }}</button>
                }
              </div>
            }
            @if (artistName()) {
              <p class="mt-2 text-zinc-300">{{ t('Fondo:', 'Background:') }} <span class="font-semibold text-zinc-50">{{ artistName() }}</span></p>
            }
          } @else {
            <label class="mt-3 block">
              <span class="text-zinc-300">{{ t('Sube una imagen (se queda en tu navegador)', 'Upload an image (it stays in your browser)') }}</span>
              <input type="file" accept="image/*" (change)="onFile($event)" class="mt-1 block w-full text-zinc-200 file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-full file:border-0 file:bg-zinc-700 file:px-4 file:text-zinc-100" />
            </label>
            @if (fileName()) {
              <p class="mt-2 text-zinc-300">{{ t('Usando:', 'Using:') }} <span class="font-semibold text-zinc-50">{{ fileName() }}</span></p>
            }
            @if (fileError()) {
              <p role="alert" class="mt-2 text-red-300">{{ fileError() }}</p>
            }
          }

          @if (bgMode() !== 'theme') {
            <label class="mt-3 block">
              <span class="text-zinc-300">{{ t('Oscurecer fondo:', 'Darken background:') }} {{ dim() }}%</span>
              <input type="range" min="10" max="90" [value]="dim()" (input)="onDim($event)" class="mt-1 block min-h-11 w-full accent-emerald-500" />
            </label>
          }
        </fieldset>

        <fieldset>
          <legend class="mb-2 text-xs uppercase tracking-wide text-zinc-400">{{ t('Estilo', 'Style') }}</legend>
          <label class="flex min-h-11 items-center gap-3">
            <input type="color" [value]="accent()" (input)="onAccent($event)" class="size-9 cursor-pointer rounded border border-zinc-600 bg-transparent" />
            <span class="text-zinc-300">{{ t('Color de acento', 'Accent color') }}</span>
          </label>
          <div class="mt-2 flex gap-2">
            @for (f of formats; track f.id) {
              <button type="button" (click)="format.set(f.id)" [attr.aria-pressed]="format() === f.id" [class]="chip(format() === f.id)">{{ f.label }}</button>
            }
          </div>
        </fieldset>

        <fieldset>
          <legend class="mb-2 text-xs uppercase tracking-wide text-zinc-400">{{ t('Mostrar', 'Show') }}</legend>
          <div class="flex flex-wrap gap-2">
            <button type="button" (click)="showArtists.set(!showArtists())" [attr.aria-pressed]="showArtists()" [class]="chip(showArtists())">{{ t('Artistas', 'Artists') }}</button>
            <button type="button" (click)="showTracks.set(!showTracks())" [attr.aria-pressed]="showTracks()" [class]="chip(showTracks())">{{ t('Canciones', 'Songs') }}</button>
            <button type="button" (click)="showWave.set(!showWave())" [attr.aria-pressed]="showWave()" [class]="chip(showWave())">{{ t('Huella sonora', 'Sound print') }}</button>
            <button type="button" (click)="showStats.set(!showStats())" [attr.aria-pressed]="showStats()" [class]="chip(showStats())">{{ t('Resumen', 'Summary') }}</button>
            <button type="button" (click)="showVinyl.set(!showVinyl())" [attr.aria-pressed]="showVinyl()" [class]="chip(showVinyl())">{{ t('Vinilo', 'Vinyl') }}</button>
          </div>
        </fieldset>

        @if (showVinyl()) {
          <fieldset>
            <legend class="mb-2 text-xs uppercase tracking-wide text-zinc-400">{{ t('Imagen del vinilo (álbum o artista)', 'Vinyl image (album or artist)') }}</legend>
            <label class="mb-3 block">
              <span class="text-zinc-300">{{ t('Busca un álbum o artista', 'Search an album or artist') }}</span>
              <input
                type="search"
                [value]="vinylQuery()"
                (input)="onVinylSearch($event)"
                [placeholder]="t('Ej: Abbey Road, Karol G…', 'E.g. Abbey Road, Karol G…')"
                class="mt-1 block min-h-11 w-full rounded-lg border border-zinc-600 bg-zinc-800 px-3 text-zinc-100 placeholder:text-zinc-400"
              />
            </label>
            @if (vinylStatus()) {
              <p role="status" class="mb-2 text-zinc-300">{{ vinylStatus() }}</p>
            }
            @if (vinylResults().length > 0) {
              <ul class="mb-3 grid gap-2 sm:grid-cols-2">
                @for (r of vinylResults(); track r.url) {
                  <li>
                    <button type="button" (click)="pickVinyl(r)" [attr.aria-pressed]="coverUrl() === r.url" [class]="chip(coverUrl() === r.url) + ' flex w-full items-center gap-2 text-left'">
                      <img [src]="r.thumb" crossorigin="anonymous" alt="" width="28" height="28" class="size-7 rounded object-cover" />
                      <span class="truncate">{{ r.label }}</span>
                    </button>
                  </li>
                }
              </ul>
            }
            <div class="flex flex-wrap gap-2">
              <button type="button" (click)="coverChoice.set('')" [attr.aria-pressed]="!coverUrl()" [class]="chip(!coverUrl())">{{ t('Ninguna', 'None') }}</button>
              @for (c of vinylImages(); track c.url) {
                <button
                  type="button"
                  (click)="coverChoice.set(c.url)"
                  [attr.aria-pressed]="coverUrl() === c.url"
                  [attr.aria-label]="c.label"
                  [title]="c.label"
                  class="size-12 overflow-hidden rounded-lg border-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  [class]="coverUrl() === c.url ? 'border-white' : 'border-transparent'"
                ><img [src]="c.thumb" crossorigin="anonymous" alt="" width="44" height="44" loading="lazy" class="size-full object-cover" /></button>
              }
            </div>
          </fieldset>
        }
      </div>
    </div>
  `,
})
export class ShareCard {
  protected readonly t = t;
  protected readonly W = W;
  protected readonly themes = THEMES;
  protected readonly bgModes: { id: BgMode; label: string }[] = [
    { id: 'theme', get label() { return t('Tema', 'Theme'); } },
    { id: 'album', get label() { return t('Portada de álbum', 'Album cover'); } },
    { id: 'artist', get label() { return t('Foto de artista', 'Artist photo'); } },
    { id: 'upload', get label() { return t('Mi imagen', 'My image'); } },
  ];
  protected readonly formats: { id: Format; label: string }[] = [
    { id: 'post', label: 'Post 4:5' },
    { id: 'story', label: 'Story 9:16' },
  ];

  /** Faltan datos por llegar: la tarjeta no muestra conclusiones ni se puede exportar. */
  readonly pending = input(false);
  readonly name = input('Tu música');
  readonly genres = input<GenreShare[]>([]);
  readonly artists = input<string[]>([]);
  readonly recos = input<Recommendation[]>([]);
  readonly tracks = input<string[]>([]);
  readonly rangeLabel = input('');
  readonly avatar = input<string | null>(null);
  readonly artistImages = input<(string | null)[]>([]);

  readonly covers = input<AlbumCover[]>([]);

  /** null = por defecto (la primera); '' = vinilo liso. */
  protected readonly coverChoice = signal<string | null>(null);
  protected readonly coverUrl = computed(() => {
    const choice = this.coverChoice();
    if (choice === '') return null;
    const images = this.vinylImages();
    return (images.find((c) => c.url === choice) ?? images[0])?.url ?? null;
  });
  /** Portadas de las canciones top y, después, fotos de los artistas top. */
  protected readonly vinylImages = computed(() => {
    const names = this.artists();
    const photos = this.artistImages()
      .slice(0, 6)
      .flatMap((url, i) => (url ? [{ url, thumb: url, label: t('Foto de ', 'Photo of ') + (names[i] ?? t('artista', 'artist')) }] : []));
    const all = [...this.covers().map((c) => ({ url: c.url, thumb: c.thumb, label: t('Portada de ', 'Cover of ') + c.name })), ...photos];
    const picked = this.vinylPicked();
    return picked && !all.some((i) => i.url === picked.url) ? [...all, picked] : all;
  });
  protected readonly vinylQuery = signal('');
  protected readonly vinylResults = signal<{ url: string; thumb: string; label: string }[]>([]);
  protected readonly vinylStatus = signal('');
  private readonly vinylPicked = signal<{ url: string; thumb: string; label: string } | null>(null);
  private vinylTimer: ReturnType<typeof setTimeout> | undefined;

  protected pickVinyl(image: { url: string; thumb: string; label: string }): void {
    this.vinylPicked.set(image);
    this.coverChoice.set(image.url);
  }

  protected onVinylSearch(ev: Event): void {
    const q = (ev.target as HTMLInputElement).value;
    this.vinylQuery.set(q);
    clearTimeout(this.vinylTimer);
    this.vinylResults.set([]);
    this.vinylStatus.set(q.trim().length < 2 ? '' : t('Buscando…', 'Searching…'));
    if (q.trim().length < 2) return;
    this.vinylTimer = setTimeout(async () => {
      try {
        const found = await this.api.searchImages(q.trim());
        if (this.vinylQuery() !== q) return; // ya se escribió otra cosa
        this.vinylResults.set(found);
        this.vinylStatus.set(found.length ? '' : t('No encontramos resultados.', 'No results found.'));
      } catch (e) {
        if (this.vinylQuery() === q) this.vinylStatus.set(e instanceof Error ? e.message : t('No se pudo buscar.', 'Couldn’t search.'));
      }
    }, 350);
  }
  protected readonly bgCoverChoice = signal<string | null>(null);
  protected readonly albumQuery = signal('');
  protected readonly albumResults = signal<{ url: string; thumb: string; label: string }[]>([]);
  protected readonly albumStatus = signal('');
  private readonly albumPicked = signal<string | null>(null);
  private albumTimer: ReturnType<typeof setTimeout> | undefined;

  protected onAlbumSearch(ev: Event): void {
    const q = (ev.target as HTMLInputElement).value;
    this.albumQuery.set(q);
    clearTimeout(this.albumTimer);
    this.albumResults.set([]);
    this.albumStatus.set(q.trim().length < 2 ? '' : t('Buscando…', 'Searching…'));
    if (q.trim().length < 2) return;
    this.albumTimer = setTimeout(async () => {
      try {
        const found = await this.api.searchAlbums(q.trim());
        if (this.albumQuery() !== q) return; // ya se escribió otra cosa
        this.albumResults.set(found);
        this.albumStatus.set(found.length ? '' : t('No encontramos álbumes con ese nombre.', 'We couldn’t find albums with that name.'));
      } catch (e) {
        if (this.albumQuery() === q) this.albumStatus.set(e instanceof Error ? e.message : t('No se pudo buscar.', 'Couldn’t search.'));
      }
    }, 350);
  }

  protected pickAlbum(c: { url: string }): void {
    this.albumPicked.set(c.url);
    this.bgCoverChoice.set(c.url);
  }

  protected readonly bgCover = computed(() => {
    const choice = this.bgCoverChoice();
    if (choice && choice === this.albumPicked()) return choice;
    const covers = this.covers();
    return (covers.find((c) => c.url === this.bgCoverChoice()) ?? covers[0])?.url ?? null;
  });
  protected readonly status = signal('');
  protected readonly theme = signal<ThemeId>('esmeralda');
  protected readonly bgMode = signal<BgMode>('theme');
  protected readonly accent = signal(THEMES[0].accent);
  protected readonly format = signal<Format>('post');
  protected readonly dim = signal(55);
  protected readonly artistBg = signal<string | null>(null);
  protected readonly artistName = signal('');
  protected readonly query = signal('');
  protected readonly results = signal<SpotifyArtist[]>([]);
  protected readonly searching = signal(false);
  protected readonly searchError = signal('');
  protected readonly fileName = signal('');
  protected readonly fileError = signal('');
  private readonly api = inject(SpotifyApiService);
  private searchTimer: ReturnType<typeof setTimeout> | undefined;
  protected readonly upload = signal<string | null>(null);
  protected readonly showArtists = signal(true);
  protected readonly showTracks = signal(true);
  protected readonly showWave = signal(true);
  protected readonly showStats = signal(true);
  protected readonly showVinyl = signal(true);

  protected readonly height = computed(() => (this.format() === 'story' ? 1920 : 1350));
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('cv');
  private readonly cache = new Map<string, Promise<HTMLImageElement | null>>();
  private token = 0;

  private readonly tagline = computed(() => {
    const r = this.rangeLabel();
    const ideal = this.recos()[0]?.name;
    const period = r === t('Siempre', 'All time') ? t('desde siempre', 'all time') : r ? t(`últimos ${r}`, `last ${r}`) : '';
    if (this.pending() || !ideal) return period ? `${t('Tu música', 'Your music')} · ${period}` : '';
    return `${t('Tu sonido pide', 'Your sound calls for')} ${ideal.toLowerCase()}${period ? ` · ${period}` : ''}`;
  });
  private readonly personality = computed(() => {
    if (this.pending()) return t('Calculando…', 'Calculating…');
    if (this.genres().length === 0) return t('Por descubrir', 'To be discovered');
    const base = personalities()[this.recos()[0]?.slug ?? ''];
    const eclectic = this.genres().length >= 5;
    return t(
      `${base ?? 'Explorador musical'} ${eclectic ? (base ? 'ecléctica' : 'ecléctico') : 'de culto'}`,
      `${eclectic ? 'Eclectic' : 'Cult'} ${base ?? 'music explorer'}`,
    );
  });
  private readonly dominant = computed(() => {
    const g = this.genres()[0];
    if (this.pending()) return t('Calculando…', 'Calculating…');
    return g ? g.genre : t('Sin datos', 'No data');
  });
  private readonly ideal = computed(() => (this.pending() ? t('Calculando…', 'Calculating…') : (this.recos()[0]?.name ?? t('Por descubrir', 'To be discovered'))));

  private readonly bgUrl = computed(() => {
    const mode = this.bgMode();
    if (mode === 'upload') return this.upload();
    if (mode === 'album') return this.bgCover();
    if (mode === 'artist') return this.artistBg();
    return null;
  });

  /** Todo lo que influye en el dibujo; el effect lo lee de forma síncrona para rastrear cambios. */
  private readonly state = computed(() => ({
    lang: lang(),
    name: this.name(),
    genres: this.genres().slice(0, 4),
    pending: this.pending(),
    artists: this.artists().slice(0, 3),
    tracks: this.tracks().slice(0, 3),
    tagline: this.tagline(),
    personality: this.personality(),
    dominant: this.dominant(),
    ideal: this.ideal(),
    avatar: this.avatar(),
    bgImage: this.bgUrl(),
    cover: this.showVinyl() ? this.coverUrl() : null,
    theme: this.activeTheme(),
    accent: this.accent(),
    dim: this.dim() / 100,
    H: this.height(),
    showArtists: this.showArtists(),
    showTracks: this.showTracks(),
    showWave: this.showWave(),
    showStats: this.showStats(),
    showVinyl: this.showVinyl(),
  }));

  constructor() {
    effect(() => {
      const cv = this.canvas()?.nativeElement;
      const st = this.state();
      if (cv) void this.render(cv, st);
    });
  }

  protected chip(active: boolean): string {
    return (
      'min-h-11 rounded-full border px-4 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ' +
      (active ? 'border-accent bg-accent text-black' : 'border-zinc-600 text-zinc-100 hover:border-accent hover:text-accent')
    );
  }

  /** Color de fondo elegido a mano; null = el del tema. */
  private readonly customBg = signal<string | null>(null);
  private readonly activeTheme = computed(() => {
    const base = THEMES.find((t) => t.id === this.theme()) ?? THEMES[0];
    const c = this.customBg();
    return c ? { ...base, stops: [this.shade(c, 0.55), '#18181b', '#000000'] as [string, string, string] } : base;
  });
  protected readonly bgColor = computed(() => this.customBg() ?? this.activeTheme().stops[0]);

  protected onBgColor(ev: Event): void {
    this.customBg.set((ev.target as HTMLInputElement).value);
  }

  /** Oscurece un color hex multiplicando sus canales: el degradado del fondo parte de un tono profundo. */
  private shade(hex: string, factor: number): string {
    const n = parseInt(hex.slice(1), 16);
    const ch = (v: number) => Math.round(v * factor).toString(16).padStart(2, '0');
    return '#' + ch((n >> 16) & 255) + ch((n >> 8) & 255) + ch(n & 255);
  }

  protected pickTheme(id: ThemeId): void {
    this.customBg.set(null);
    this.theme.set(id);
    this.accent.set((THEMES.find((t) => t.id === id) ?? THEMES[0]).accent);
  }

  protected pickTop(i: number): void {
    this.artistBg.set(this.artistImages()[i] ?? null);
    this.artistName.set(this.artists()[i] ?? '');
  }

  protected pickArtist(a: SpotifyArtist): void {
    this.artistBg.set(a.images[0]?.url ?? null);
    this.artistName.set(a.name);
  }

  protected onSearch(ev: Event): void {
    const q = (ev.target as HTMLInputElement).value;
    this.query.set(q);
    clearTimeout(this.searchTimer);
    this.searchError.set('');
    if (q.trim().length < 2) {
      this.results.set([]);
      this.searching.set(false);
      return;
    }
    this.searching.set(true);
    this.searchTimer = setTimeout(async () => {
      try {
        const found = await this.api.searchArtists(q.trim());
        if (this.query() === q) this.results.set(found);
      } catch (e) {
        this.searchError.set(e instanceof Error ? e.message : t('No se pudo buscar.', 'Couldn’t search.'));
      } finally {
        this.searching.set(false);
      }
    }, 350);
  }

  protected onDim(ev: Event): void {
    this.dim.set(Number((ev.target as HTMLInputElement).value));
  }

  protected onAccent(ev: Event): void {
    this.accent.set((ev.target as HTMLInputElement).value);
  }

  protected onFile(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    this.fileError.set('');
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.fileError.set(t('Elige un archivo de imagen (JPG, PNG, WebP…).', 'Choose an image file (JPG, PNG, WebP…).'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      this.upload.set(String(reader.result));
      this.fileName.set(file.name);
    };
    reader.onerror = () => this.fileError.set(t('No se pudo leer la imagen.', 'Couldn’t read the image.'));
    reader.readAsDataURL(file);
    input.value = '';
  }

  private logo: HTMLImageElement | null = null;

  private load(url: string | null): Promise<HTMLImageElement | null> {
    if (!url) return Promise.resolve(null);
    let p = this.cache.get(url);
    if (!p) {
      p = new Promise((resolve) => {
        const img = new Image();
        if (!url.startsWith('blob:') && !url.startsWith('data:')) img.crossOrigin = 'anonymous';
        const timer = setTimeout(() => resolve(null), 5000);
        img.onload = () => {
          clearTimeout(timer);
          resolve(img);
        };
        img.onerror = () => {
          clearTimeout(timer);
          resolve(null);
        };
        img.src = url;
      });
      this.cache.set(url, p);
    }
    return p;
  }

  /** Dibuja al instante (sin imágenes) y repinta cuando llegan; así la tarjeta nunca se queda congelada esperando. */
  private async render(cv: HTMLCanvasElement, s: ReturnType<ShareCard['state']>): Promise<void> {
    const my = ++this.token;
    this.paint(cv, s, null, null, null);
    const [photo, bg, cover, logo] = await Promise.all([this.load(s.avatar), this.load(s.bgImage), this.load(s.cover), this.load(LOGO_URL)]);
    this.logo = logo;
    if (my !== this.token || (!photo && !bg && !cover && !logo)) return; // llegó un cambio más nuevo, o no hay nada que repintar
    this.paint(cv, s, photo, bg, cover);
  }

  private paint(
    cv: HTMLCanvasElement,
    s: ReturnType<ShareCard['state']>,
    photo: HTMLImageElement | null,
    bg: HTMLImageElement | null,
    cover: HTMLImageElement | null,
  ): void {
    const H = s.H;
    const k = H / 1350;
    cv.width = W;
    cv.height = H;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const accent = s.accent;
    const font = (w: number, size: number) => `${w} ${size}px Inter, system-ui, sans-serif`;

    // ── fondo ──
    if (bg) {
      this.cover(ctx, bg, 0, 0, W, H);
      ctx.fillStyle = `rgba(0,0,0,${s.dim})`;
      ctx.fillRect(0, 0, W, H);
      const fade = ctx.createLinearGradient(0, 0, 0, H);
      fade.addColorStop(0, 'rgba(0,0,0,0.15)');
      fade.addColorStop(1, 'rgba(0,0,0,0.7)');
      ctx.fillStyle = fade;
      ctx.fillRect(0, 0, W, H);
    } else {
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, s.theme.stops[0]);
      g.addColorStop(0.5, s.theme.stops[1]);
      g.addColorStop(1, s.theme.stops[2]);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    const glow = ctx.createRadialGradient(W - 100, 140, 0, W - 100, 140, 560);
    glow.addColorStop(0, this.alpha(accent, 0.4));
    glow.addColorStop(1, this.alpha(accent, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // ── vinilo decorativo ──
    if (s.showVinyl) {
      ctx.save();
      ctx.globalAlpha = bg ? 0.55 : 1;
      // Con portada, la etiqueta crece y el disco baja hacia la esquina para no tocar la huella ni el resumen.
      const labelR = s.cover ? 130 : 72;
      ctx.translate(W - (s.cover ? 170 : 190), H - (s.cover ? 170 : 230));
      if (s.cover) {
        // Cuerpo del disco, para que se lea como vinilo sobre fondos oscuros.
        ctx.beginPath();
        ctx.arc(0, 0, 292, 0, Math.PI * 2);
        ctx.fillStyle = '#050505';
        ctx.fill();
      }
      for (let r = s.cover ? 290 : 280; r > labelR + 2; r -= 6) {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.strokeStyle = r % 12 === 0 ? (s.cover ? '#333333' : '#1f1f1f') : '#0b0b0b';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, labelR, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.fill();
      if (cover) {
        ctx.save();
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(0, 0, labelR - 5, 0, Math.PI * 2);
        ctx.clip();
        this.cover(ctx, cover, -labelR, -labelR, labelR * 2, labelR * 2);
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#0a0a0a';
      ctx.fill();
      ctx.restore();
    }

    // ── cabecera ──
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = accent;
    ctx.font = font(600, 30);
    ctx.fillText(t('TU PERFIL MUSICAL · RIFFO MUSIC', 'YOUR MUSIC PROFILE · RIFFO MUSIC'), 80, 120);
    ctx.fillStyle = accent;
    ctx.font = font(800, 84);
    // Un nombre largo se reduce antes de recortarse.
    ctx.font = font(800, Math.max(56, Math.floor(84 * Math.min(1, (W - 360) / ctx.measureText(s.name).width))));
    ctx.fillText(this.fit(ctx, s.name, W - 360), 80, 230);
    ctx.fillStyle = this.alpha(accent, 0.85);
    ctx.font = font(500, 28);
    ctx.fillText(this.fit(ctx, s.tagline, W - 360), 80, 280);

    // foto de perfil
    const ax = W - 170;
    const ay = 170;
    ctx.save();
    ctx.beginPath();
    ctx.arc(ax, ay, 100, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    if (photo) {
      this.cover(ctx, photo, ax - 100, ay - 100, 200, 200);
    } else {
      ctx.fillStyle = accent;
      ctx.fillRect(ax - 100, ay - 100, 200, 200);
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.font = font(800, 110);
      const ini = (s.name.trim()[0] ?? '♪').toUpperCase();
      ctx.fillText(ini, ax - ctx.measureText(ini).width / 2, ay + 38);
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(ax, ay, 100, 0, Math.PI * 2);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.stroke();

    // géneros (pills)
    // Siempre en una sola fila (debajo no hay sitio para otra): si no caben, se reducen en proporción.
    let x = 80;
    const y = 360;
    ctx.font = font(500, 34);
    const gap = 16;
    const padding = 56;
    const textWidth = s.genres.reduce((sum, g) => sum + ctx.measureText(g.genre).width, 0);
    const fixed = s.genres.length * padding + Math.max(0, s.genres.length - 1) * gap;
    const scale = Math.min(1, (W - 160 - fixed) / (textWidth || 1));
    ctx.font = font(500, Math.floor(34 * scale));
    for (const g of s.genres) {
      const w = ctx.measureText(g.genre).width + padding;
      ctx.fillStyle = this.alpha(accent, 0.18);
      this.pill(ctx, x, y - 44, w, 64);
      ctx.fillStyle = accent;
      ctx.fillText(g.genre, x + padding / 2, y);
      x += w + gap;
    }

    // ── bloques en dos columnas ──
    const colW = 440;
    const c2 = 80 + colW + 40;
    const label = (t: string, cx: number, cy: number) => {
      ctx.fillStyle = this.alpha(accent, 0.75); // los títulos toman el color de acento, un poco más suave que los valores
      ctx.font = font(600, 24);
      ctx.fillText(t, cx, cy);
    };
    const row1 = 470 * k;
    label(t('PERSONALIDAD', 'PERSONALITY'), 80, row1);
    ctx.fillStyle = accent;
    ctx.font = font(800, 44);
    // Hasta dos líneas: en una sola no caben los nombres largos.
    this.twoLines(ctx, s.personality, colW).forEach((line, i) => ctx.fillText(line, 80, row1 + 52 + i * 48));
    label(t('INSTRUMENTO IDEAL', 'IDEAL INSTRUMENT'), c2, row1);
    ctx.fillStyle = accent;
    ctx.font = font(800, 44);
    ctx.fillText(this.fit(ctx, s.ideal, colW), c2, row1 + 56);

    const row2 = 640 * k;
    const list = (title: string, items: string[], cx: number) => {
      label(title, cx, row2);
      ctx.fillStyle = accent;
      ctx.font = font(500, 34);
      items.forEach((t, i) => ctx.fillText(this.fit(ctx, `${i + 1}. ${t}`, colW), cx, row2 + 52 + i * 52));
    };
    if (s.showArtists && s.showTracks) {
      list(t('ARTISTAS TOP', 'TOP ARTISTS'), s.artists, 80);
      list(t('CANCIONES TOP', 'TOP SONGS'), s.tracks, c2);
    } else if (s.showArtists) list(t('ARTISTAS TOP', 'TOP ARTISTS'), s.artists, 80);
    else if (s.showTracks) list(t('CANCIONES TOP', 'TOP SONGS'), s.tracks, 80);

    // ── huella sonora: barras únicas generadas con tu nombre y géneros ──
    if (s.showWave) {
      const wy = 880 * k;
      label(t('TU HUELLA SONORA', 'YOUR SOUND PRINT'), 80, wy);
      let seed = this.hash(s.name + s.genres.map((g) => g.genre + g.pct).join('|') + s.artists.join('|'));
      const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
      const bars = 44;
      const bw = (W - 160) / bars;
      for (let i = 0; i < bars; i++) {
        const env = 0.35 + 0.65 * Math.sin((i / (bars - 1)) * Math.PI);
        const h = 20 + rnd() * 110 * env;
        ctx.fillStyle = this.alpha(accent, 0.45 + 0.55 * (h / 130));
        this.pill(ctx, 80 + i * bw, wy + 30 + (130 - h) / 2, bw * 0.62, h);
      }
    }

    // ── resumen ──
    if (s.showStats) {
      const sy = (s.showWave ? 1090 : 900) * k;
      label(t('GÉNERO DOMINANTE', 'TOP GENRE'), 80, sy);
      ctx.fillStyle = accent;
      const dominant = s.dominant.toUpperCase();
      ctx.font = font(800, 54);
      // Se reduce antes de recortar, para no perder el porcentaje.
      const size = Math.max(36, Math.floor(54 * Math.min(1, 620 / ctx.measureText(dominant).width)));
      ctx.font = font(800, size);
      ctx.fillText(this.fit(ctx, dominant, 620), 80, sy + 60);
    }

    // Marca: logo de Riffo Music centrado abajo (si aún no cargó, se escribe el nombre).
    if (this.logo) {
      const h = 64;
      const w = (this.logo.naturalWidth / this.logo.naturalHeight) * h;
      ctx.drawImage(this.logo, (W - w) / 2, H - 56 - h, w, h);
    } else {
      ctx.fillStyle = '#a1a1aa';
      ctx.font = font(500, 28);
      ctx.fillText('Riffo Music', W / 2 - ctx.measureText('Riffo Music').width / 2, H - 70);
    }
  }

  private blob(): Promise<Blob | null> {
    const cv = this.canvas()?.nativeElement;
    return new Promise((res) => (cv ? cv.toBlob((b) => res(b), 'image/png') : res(null)));
  }

  protected async download(): Promise<void> {
    const b = await this.blob();
    if (!b) {
      this.status.set(t('No se pudo generar la imagen.', 'Couldn’t generate the image.'));
      return;
    }
    const url = URL.createObjectURL(b);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mi-perfil-musical.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.status.set(t('Tarjeta descargada.', 'Card downloaded.'));
  }

  protected async share(): Promise<void> {
    const b = await this.blob();
    if (!b) {
      this.status.set(t('No se pudo generar la imagen.', 'Couldn’t generate the image.'));
      return;
    }
    const file = new File([b], 'mi-perfil-musical.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: t('Mi perfil musical · Riffo Music', 'My music profile · Riffo Music') });
        this.status.set(t('Compartida.', 'Shared.'));
      } catch {
        /* cancelado por el usuario */
      }
    } else {
      await this.download();
      this.status.set(t('Tu navegador no puede compartir: se descargó la tarjeta.', 'Your browser can’t share: the card was downloaded.'));
    }
  }

  private cover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number): void {
    const r = Math.max(w / img.width, h / img.height);
    const sw = w / r;
    const sh = h / r;
    ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
  }

  private alpha(hex: string, a: number): string {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }

  private hash(str: string): number {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    return h >>> 0;
  }

  private pill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
    const r = Math.min(h, w) / 2;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.fill();
  }

  private twoLines(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
    const words = text.split(' ');
    let n = words.length;
    while (n > 1 && ctx.measureText(words.slice(0, n).join(' ')).width > max) n--;
    const rest = words.slice(n).join(' ');
    return [this.fit(ctx, words.slice(0, n).join(' '), max), ...(rest ? [this.fit(ctx, rest, max)] : [])];
  }

  private fit(ctx: CanvasRenderingContext2D, text: string, max: number): string {
    if (ctx.measureText(text).width <= max) return text;
    let t = text;
    while (t.length > 1 && ctx.measureText(t + '…').width > max) t = t.slice(0, -1);
    return t + '…';
  }
}
