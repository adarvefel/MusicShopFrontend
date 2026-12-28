import { t } from '../../../core/i18n/i18n';
import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterNextRender, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SpotifyApiService } from '../../../core/spotify/spotify-api.service';
import { SpotifyAuthService } from '../../../core/spotify/spotify-auth.service';
import { SpotifyPlaylist, SpotifyTrack } from '../../spotify/models/spotify.models';
import { SpotifyPlayer } from '../data-access/spotify-player';
import { TurntableState, TurntableTab } from '../data-access/turntable-state';

interface Disc {
  id: number;
  title: string;
  artist: string;
  label: string;
  ring: string;
  transpose: number;
}

type Tab = TurntableTab;
interface CrateItem {
  key: string;
  kind: 'pl' | 'tr' | 'demo';
  discId: number;
  title: string;
  artist: string;
  cover: string | null;
  color: string;
  ring: string;
}

const DISCS: Disc[] = [
  { id: 0, title: 'Midnight Groove', artist: 'Riffo Music Sessions', label: '#1DB954', ring: '#168a3f', transpose: 0 },
  { id: 1, title: 'Neon Sunday', artist: 'Lo-Fi Collective', label: '#e4e4e7', ring: '#a1a1aa', transpose: 3 },
  { id: 2, title: 'Amber Hours', artist: 'The Vinyl Club', label: '#fbbf24', ring: '#b7791f', transpose: -2 },
];

const DEMO_ITEMS: CrateItem[] = DISCS.map((d) => ({
  key: 'demo:' + d.id, kind: 'demo', discId: d.id, title: d.title, artist: d.artist, cover: null, color: d.label, ring: d.ring,
}));

// Progresión Am - F - C - G (raíz del bajo y acorde en notas MIDI)
const PROG: { bass: number; chord: number[] }[] = [
  { bass: 45, chord: [57, 60, 64] },
  { bass: 41, chord: [53, 57, 60] },
  { bass: 48, chord: [55, 60, 64] },
  { bass: 43, chord: [55, 59, 62] },
];
const BASS_PATTERN = [1, 0, 0, 1, 0, 1, 0, 0];
const BASE_OMEGA = 200; // grados/s a 33⅓ rpm
const BAR_COUNT = 16;
const TRACK_SECONDS = 96;
const midi = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

@Component({
  selector: 'app-turntable',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block w-full max-w-lg mx-auto min-w-0 md:max-w-[min(100%,34rem)]' },
  template: `
    <div class="deck relative mx-auto w-full rounded-3xl border border-zinc-800 bg-zinc-950/80 p-3 shadow-2xl backdrop-blur-sm sm:p-4">
      <div class="stage relative w-full">
        <div class="platter" #platter aria-hidden="true"
          (pointerdown)="onDown($event)" (pointermove)="onMove($event)" (pointerup)="onUp($event)" (pointercancel)="onUp($event)">
          <div class="spin" #spin>
            <svg viewBox="0 0 200 200" class="size-full">
              <circle cx="100" cy="100" r="99" fill="#0a0a0a" stroke="#27272a" />
              @for (r of grooves; track r) {
                <circle cx="100" cy="100" [attr.r]="r" fill="none" stroke="#1f1f23" stroke-width="0.7" />
              }
            </svg>
            @for (d of [disc()]; track labelKey()) {
              <div class="label" [style.background]="'radial-gradient(circle at 35% 30%, ' + d.label + ', ' + d.ring + ')'">
                @if (cover(); as src) {
                  <img [src]="src" alt="" class="absolute inset-0 size-full rounded-full object-cover" />
                } @else {
                  <svg viewBox="0 0 24 24" class="size-3/5" fill="none" stroke="#000" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M9 18V5l11-2v13" />
                    <circle cx="6" cy="18" r="3" fill="#000" />
                    <circle cx="17" cy="16" r="3" fill="#000" />
                  </svg>
                }
                <span class="hole"></span>
              </div>
            }
          </div>
          <div class="sheen"></div>
        </div>
        <div class="arm" [class.down]="playing()" [class.lift]="swapping()" aria-hidden="true">
          <svg viewBox="0 0 120 220" class="size-full overflow-visible">
            <circle cx="96" cy="24" r="16" fill="#27272a" stroke="#52525b" />
            <circle cx="96" cy="24" r="6" fill="#71717a" />
            <path d="M96 24 L96 150 L50 205" fill="none" stroke="#a1a1aa" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
            <rect x="34" y="198" width="26" height="14" rx="3" fill="#d4d4d8" transform="rotate(-38 47 205)" />
          </svg>
        </div>
      </div>

      <div class="mt-3 flex items-center gap-3">
        <button type="button" class="play grid size-14 shrink-0 place-items-center rounded-full bg-accent text-black hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover"
          [attr.aria-pressed]="playing()" [attr.aria-label]="playing() ? t('Pausar', 'Pause') : t('Reproducir', 'Play')" (click)="toggle()">
          @if (playing()) {
            <svg viewBox="0 0 24 24" class="size-7" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
          } @else {
            <svg viewBox="0 0 24 24" class="size-7" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10-6.5a1 1 0 0 0 0-1.72l-10-6.5A1 1 0 0 0 8 5.5z" /></svg>
          }
        </button>
        @if (sOn() && sp.track()) {
          <button type="button" class="chipbtn grid size-11 shrink-0 place-items-center rounded-full border border-zinc-600 text-zinc-100 hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover"
            [attr.aria-label]="t('Pista anterior', 'Previous track')" (click)="sp.previousTrack()">
            <svg viewBox="0 0 24 24" class="size-5" fill="currentColor" aria-hidden="true"><path d="M6 5h2v14H6zM20 5.5v13a.8.8 0 0 1-1.25.66L9.5 12.66a.8.8 0 0 1 0-1.32l9.25-6.5A.8.8 0 0 1 20 5.5z" /></svg>
          </button>
          <button type="button" class="chipbtn grid size-11 shrink-0 place-items-center rounded-full border border-zinc-600 text-zinc-100 hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover"
            [attr.aria-label]="t('Pista siguiente', 'Next track')" (click)="sp.nextTrack()">
            <svg viewBox="0 0 24 24" class="size-5" fill="currentColor" aria-hidden="true"><path d="M16 5h2v14h-2zM4 5.5v13a.8.8 0 0 0 1.25.66l9.25-6.5a.8.8 0 0 0 0-1.32l-9.25-6.5A.8.8 0 0 0 4 5.5z" /></svg>
          </button>
        }
        <div class="min-w-0 flex-1" aria-live="polite">
          <p class="text-[0.6875rem] font-medium uppercase tracking-[0.18em] text-accent">{{ playing() ? 'Now playing' : (sOn() ? t('En pausa', 'Paused') : t('Listo', 'Ready')) }}</p>
          <p class="truncate font-display text-lg leading-tight text-zinc-50">{{ title() }}</p>
          <p class="truncate text-xs text-zinc-300">{{ artist() }}</p>
        </div>
        <div class="eqbars flex h-10 w-16 shrink-0 items-end gap-px" #eq aria-hidden="true">
          @for (b of barIdx; track b) {
            <span class="ebar"></span>
          }
        </div>
      </div>

      <div class="mt-3 h-1 overflow-hidden rounded-full bg-zinc-800" aria-hidden="true">
        <div class="progress h-full w-full bg-accent" #progress></div>
      </div>

      <div class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3">
        <div class="flex items-center gap-2" role="group" [attr.aria-label]="t('Velocidad', 'Speed')">
          @for (s of speeds; track s.v) {
            <button type="button" class="chipbtn inline-flex min-h-11 items-center rounded-full border px-4 py-1.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover"
              [class]="rpm() === s.v ? 'border-accent bg-accent text-black' : 'border-zinc-600 text-zinc-100 hover:border-accent hover:text-accent'"
              [attr.aria-pressed]="rpm() === s.v" (click)="setRpm(s.v)">{{ s.label }} rpm</button>
          }
        </div>
        <label class="flex min-w-32 flex-1 items-center gap-2 text-xs text-zinc-300">
          <span>{{ t('Volumen', 'Volume') }}</span>
          <input type="range" min="0" max="100" step="1" [value]="volume()" [attr.aria-label]="t('Volumen', 'Volume')" (input)="onVolume($event)"
            class="h-6 min-w-0 flex-1 cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover" />
        </label>
      </div>

      <section class="mt-4 min-w-0" [attr.aria-label]="t('Elige tu música', 'Choose your music')">
        <div class="flex flex-wrap items-center gap-2">
          <div class="flex flex-wrap items-center gap-2" role="group" [attr.aria-label]="t('Filtrar música', 'Filter music')">
            @for (tb of tabs(); track tb.v) {
              <button type="button" class="chipbtn inline-flex min-h-11 items-center rounded-full border px-4 py-1.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover"
                [class]="(tab() === tb.v || tb.v === 'demo') ? 'border-accent bg-accent text-black' : 'border-zinc-600 text-zinc-100 hover:border-accent hover:text-accent'"
                [attr.aria-pressed]="tab() === tb.v || tb.v === 'demo'" (click)="setTab(tb.v)">{{ tb.label }}</button>
            }
          </div>
          @if (sOn()) {
            <input type="search" [value]="query()" (input)="onQuery($event)" [attr.aria-label]="t('Buscar en tu música', 'Search your music')" [placeholder]="t('Buscar…', 'Search…')" autocomplete="off"
              class="min-h-11 min-w-0 flex-1 basis-32 rounded-full border border-zinc-600 bg-zinc-900 px-4 text-sm text-zinc-100 placeholder:text-zinc-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover" />
          }
        </div>

        @if (focused(); as f) {
          <div class="mt-3 flex min-w-0 items-center gap-3" (touchstart)="swipeStart($event)" (touchend)="swipeEnd($event)">
            <div class="size-14 shrink-0 overflow-hidden rounded-md" [style.background]="f.cover ? null : coverBg(f)">
              @if (f.cover) { <img [src]="f.cover" alt="" class="size-full object-cover" /> }
            </div>
            <div class="min-w-0 flex-1" aria-live="polite">
              <p class="truncate font-display text-sm leading-tight text-zinc-50">{{ f.title }}</p>
              <p class="truncate text-xs text-zinc-300">{{ f.artist }}</p>
            </div>
            <button type="button" class="chipbtn grid size-11 shrink-0 place-items-center rounded-full border border-zinc-600 text-zinc-100 hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover"
              [attr.aria-label]="t('Disco anterior', 'Previous record')" (click)="move(-1)">
              <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
            </button>
            <button type="button" class="chipbtn grid size-11 shrink-0 place-items-center rounded-full border border-zinc-600 text-zinc-100 hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover"
              [attr.aria-label]="t('Disco siguiente', 'Next record')" (click)="move(1)">
              <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
            </button>
          </div>
          <button type="button" class="chipbtn mt-2 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-accent px-4 text-sm font-semibold text-black hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover"
            [attr.aria-label]="t('Reproducir ', 'Play ') + f.title" (click)="play(f)">{{ t('Poner este disco', 'Play this record') }}</button>
        }

        <div class="relative mt-3">
          @if (sOn() && load() === 'loading' && items().length === 0) {
            <div class="flex gap-3 overflow-hidden" role="status" [attr.aria-label]="t('Cargando tu música', 'Loading your music')">
              @for (n of skeleton; track n) {
                <div class="w-28 shrink-0 animate-pulse"><div class="aspect-square rounded-md bg-zinc-800"></div><div class="mt-2 h-3 w-4/5 rounded bg-zinc-800"></div></div>
              }
            </div>
          } @else if (sOn() && load() === 'error' && items().length === 0) {
            <div class="rounded-xl border border-zinc-700 p-4 text-center text-sm text-zinc-200" role="alert">
              <p>{{ t(t('No se pudo cargar tu música de Spotify.', 'Couldn’t load your Spotify music.'), 'Couldn’t load your Spotify music.') }}</p>
              <button type="button" class="chipbtn mt-2 inline-flex min-h-11 items-center rounded-full border border-accent px-4 text-xs font-semibold text-accent hover:bg-accent hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover" (click)="loadSources()">{{ t('Reintentar', 'Retry') }}</button>
            </div>
          } @else if (items().length === 0) {
            <p class="rounded-xl border border-zinc-800 p-4 text-center text-sm text-zinc-300">
              {{ query() ? t('Sin resultados para "', 'No results for "') + query() + '".' : t('No hay música para mostrar todavía.', 'No music to show yet.') }}
            </p>
          } @else {
            <div class="crate flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-3 pt-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover" role="listbox" tabindex="0"
              [attr.aria-label]="t('Estante de discos', 'Record shelf')" aria-orientation="horizontal" [attr.aria-activedescendant]="focused() ? 'crate-' + focusedIndex() : null"
              (keydown)="onCrateKey($event)">
              @for (it of items(); track it.key; let i = $index) {
                <div class="crate-item crate-in w-28 shrink-0 snap-center cursor-pointer select-none" role="option" [id]="'crate-' + i" [attr.aria-selected]="it.key === current()"
                  [attr.aria-label]="it.title + ', ' + it.artist" [style.animation-delay.ms]="(i < 12 ? i : 12) * 40"
                  [class.is-focus]="focused()?.key === it.key" (click)="setFocus(it.key)" (dblclick)="play(it)">
                  <div class="cover relative aspect-square overflow-hidden rounded-md"
                    [class]="it.key === current() ? 'ring-2 ring-accent' : 'ring-1 ring-zinc-700'" [style.background]="it.cover ? null : coverBg(it)">
                    @if (it.cover) {
                      <img [src]="it.cover" alt="" loading="lazy" class="size-full object-cover" />
                    } @else {
                      <svg viewBox="0 0 24 24" class="absolute inset-0 m-auto size-1/2" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" fill="#000" /><circle cx="17" cy="16" r="3" fill="#000" />
                      </svg>
                    }
                    @if (it.key === current()) {
                      <span class="mini absolute bottom-1 right-1 flex h-4 items-end gap-0.5 rounded bg-black/70 px-1 py-0.5" [class.off]="!playing()" aria-hidden="true">
                        <span></span><span></span><span></span>
                      </span>
                    }
                  </div>
                  <p class="mt-1.5 truncate text-xs" [class]="it.key === current() ? 'font-semibold text-accent' : 'text-zinc-200'">{{ it.title }}</p>
                </div>
              }
            </div>
            <p class="sr-only" aria-live="polite">{{ items().length }} {{ t('discos', 'records') }}</p>
          }
        </div>

        @if (!sOn()) {
          <div class="mt-3 text-xs text-zinc-300" aria-live="polite">
            @if (hint(); as h) {
              @if (h.link) {
                <a routerLink="/spotify" class="inline-block rounded-full border border-accent px-3 py-1.5 font-semibold text-accent hover:bg-accent hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover">{{ h.text }}</a>
              } @else {
                {{ h.text }}
              }
            }
          </div>
        }
        @if (sp.notice(); as n) { <p role="alert" class="mt-2 text-xs text-red-300">{{ n }}</p> }
      </section>
      <div #flyer class="flyer" aria-hidden="true"></div>
      <p class="sr-only">{{ t('Para hacer scratch, arrastra el disco con el puntero o el dedo.', 'To scratch, drag the record with your pointer or finger.') }}</p>
    </div>
  `,
  styles: `
    :host { --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1); --ease-out: cubic-bezier(0.23, 1, 0.32, 1); }
    .stage { aspect-ratio: 1; container-type: inline-size; }
    .platter { position: absolute; left: 0; top: 5%; width: 88%; aspect-ratio: 1; border-radius: 9999px; touch-action: none; cursor: grab; box-shadow: 0 5cqw 12cqw rgba(0, 0, 0, 0.6); user-select: none; -webkit-user-select: none; }
    .platter:active { cursor: grabbing; }
    .spin { position: absolute; inset: 0; border-radius: 9999px; will-change: transform; transform: rotate(0deg); }
    .label { position: absolute; left: 33%; top: 33%; width: 34%; height: 34%; border-radius: 9999px; display: grid; place-items: center; animation: disc-in 400ms var(--ease-out) both; }
    .hole { position: absolute; left: 50%; top: 50%; width: 9%; height: 9%; margin: -4.5% 0 0 -4.5%; border-radius: 9999px; background: #09090b; }
    @keyframes disc-in { from { opacity: 0; transform: rotate(-60deg); } to { opacity: 1; transform: none; } }
    .sheen { position: absolute; inset: 0; border-radius: 9999px; pointer-events: none; background: conic-gradient(from 20deg, transparent 0 10%, rgba(255, 255, 255, 0.16) 16%, transparent 24% 60%, rgba(255, 255, 255, 0.12) 66%, transparent 74%); }
    .arm { position: absolute; top: -2%; right: 0; width: 34%; aspect-ratio: 120 / 220; pointer-events: none; transform-origin: 80% 11%; transform: rotate(-20deg); transition: transform 900ms var(--ease-in-out); }
    .arm.down { transform: rotate(8deg); }
    .arm.lift { transform: rotate(-20deg); transition-duration: 260ms; }
    .flyer { position: absolute; left: 0; top: 0; z-index: 20; border-radius: 6px; pointer-events: none; opacity: 0; transform-origin: 0 0; will-change: transform, opacity; }
    .crate { scrollbar-width: thin; scrollbar-color: #3f3f46 transparent; overscroll-behavior-x: contain; scroll-padding-inline: 0.5rem; }
    .crate-item { outline: none; -webkit-tap-highlight-color: transparent; }
    .crate-item .cover { transition: transform 260ms var(--ease-out); }
    .crate-item.is-focus .cover { transform: translateY(-4px); box-shadow: 0 0 0 2px #fff; }
    @media (hover: hover) {
      .crate-item:hover .cover { transform: translateY(-6px) rotate(-2deg); }
    }
    .crate-in { animation: crate-in 360ms var(--ease-out) both; }
    @keyframes crate-in { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
    .mini span { width: 3px; height: 100%; background: #1db954; border-radius: 1px; transform-origin: bottom; animation: mini-eq 700ms ease-in-out infinite alternate; }
    .mini span:nth-child(2) { animation-delay: -250ms; animation-duration: 550ms; }
    .mini span:nth-child(3) { animation-delay: -450ms; animation-duration: 850ms; }
    .mini.off span { animation: none; transform: scaleY(0.4); }
    @keyframes mini-eq { from { transform: scaleY(0.25); } to { transform: scaleY(1); } }
    .progress { transform-origin: left; transform: scaleX(0); will-change: transform; }
    .ebar { flex: 1 1 0; height: 100%; border-radius: 2px 2px 0 0; background: #1db954; transform-origin: bottom; transform: scaleY(0.06); will-change: transform; }
    .play, .chipbtn { transition: transform 160ms var(--ease-out), background-color 200ms var(--ease-out); }
    .play:active, .chipbtn:active { transform: scale(0.96); }
    @media (prefers-reduced-motion: reduce) {
      .arm { transition: none; }
      .crate-in { animation: fade-in 200ms ease-out both; }
      .crate-item .cover, .crate-item:hover .cover, .crate-item.is-focus .cover { transition: none; transform: none; }
      .mini span { animation: none; transform: scaleY(0.6); }
      .label { animation: fade-in 200ms ease-out both; }
      @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
      .play, .chipbtn { transition: background-color 200ms ease-out; }
    }
  `,
})
export class Turntable implements OnDestroy {
  protected readonly t = t;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly sp = inject(SpotifyPlayer);
  private readonly st = inject(TurntableState);
  private readonly spAuth = inject(SpotifyAuthService);
  private readonly spApi = inject(SpotifyApiService);

  protected readonly sOn = this.sp.ready;
  protected readonly playlists = this.st.playlists;
  protected readonly tracks = this.st.tracks;
  protected readonly selected = this.st.selected;
  protected readonly cover = computed(() => (this.sOn() ? (this.sp.track()?.cover ?? null) : null));
  protected readonly title = computed(() => (this.sOn() ? (this.sp.track()?.title ?? t('Elige tu música', 'Choose your music')) : DISCS[this.discIdx()].title));
  protected readonly artist = computed(() => (this.sOn() ? (this.sp.track()?.artist ?? 'Spotify') : DISCS[this.discIdx()].artist));
  protected readonly hint = computed<{ text: string; link: boolean } | null>(() => {
    if (!this.spAuth.configured) return { text: t('Spotify no configurado', 'Spotify not set up'), link: true };
    if (!this.spAuth.connected()) return this.spAuth.restoring() ? null : { text: t('Conectar Spotify', 'Connect Spotify'), link: true };
    if (this.sp.status() === 'unavailable') return { text: this.sp.message() ?? t('Spotify no está disponible. Requiere Premium.', 'Spotify is unavailable. Premium required.'), link: false };
    return { text: t('Conectando con Spotify…', 'Connecting to Spotify…'), link: false };
  });

  protected readonly load = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  protected readonly tab = this.st.tab;
  protected readonly query = this.st.query;
  protected readonly focusKey = this.st.focusKey;
  protected readonly swapping = signal(false);
  protected readonly skeleton = [0, 1, 2, 3, 4];
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private flyerEl?: HTMLElement;

  protected readonly tabs = computed<{ v: Tab; label: string }[]>(() =>
    this.sOn()
      ? [{ v: 'all', label: t('Todo', 'All') }, { v: 'pl', label: 'Playlists' }, { v: 'tr', label: t('Más escuchadas', 'Top tracks') }]
      : [{ v: 'demo', label: t('Discos demo', 'Demo records') }],
  );
  protected readonly items = computed<CrateItem[]>(() => {
    let list: CrateItem[];
    if (!this.sOn()) {
      list = DEMO_ITEMS;
    } else {
      const tab = this.tab();
      const pls: CrateItem[] = tab === 'tr' ? [] : this.playlists().map((p) => ({
        key: 'pl:' + p.uri, kind: 'pl', discId: -1, title: p.name,
        artist: p.tracks ? 'Playlist · ' + p.tracks.total + t(' canciones', ' songs') : 'Playlist',
        cover: p.images?.[0]?.url ?? null, color: '#1DB954', ring: '#168a3f',
      }));
      const trs: CrateItem[] = tab === 'pl' ? [] : this.tracks().map((x) => ({
        key: 'tr:' + x.uri, kind: 'tr', discId: -1, title: x.name,
        artist: x.artists.map((a) => a.name).join(', '),
        cover: x.album.images[0]?.url ?? null, color: '#e4e4e7', ring: '#a1a1aa',
      }));
      list = [...pls, ...trs];
    }
    const q = this.query().trim().toLowerCase();
    return q && this.sOn() ? list.filter((i) => (i.title + ' ' + i.artist).toLowerCase().includes(q)) : list;
  });
  /** Clave del disco en el plato. */
  protected readonly current = computed(() => (this.sOn() ? this.selected() : 'demo:' + this.discIdx()));
  protected readonly focusedIndex = computed(() => {
    const list = this.items();
    const i = list.findIndex((x) => x.key === this.focusKey());
    if (i >= 0) return i;
    const c = list.findIndex((x) => x.key === this.current());
    return c >= 0 ? c : 0;
  });
  protected readonly focused = computed<CrateItem | null>(() => this.items()[this.focusedIndex()] ?? null);
  protected readonly labelKey = computed(() => (this.cover() ?? 'd' + this.discIdx()));

  protected readonly discs = DISCS;
  protected readonly grooves = [44, 50, 56, 62, 68, 74, 80, 86, 92, 96];
  protected readonly barIdx = Array.from({ length: BAR_COUNT }, (_, i) => i);
  protected readonly speeds = [
    { v: 33, label: '33' },
    { v: 45, label: '45' },
  ];
  protected readonly playing = signal(false);
  protected readonly rpm = this.st.rpm;
  protected readonly volume = this.st.volume;
  protected readonly discIdx = this.st.discIdx;
  protected disc = () => DISCS[this.discIdx()];

  private spinEl?: HTMLElement;
  private platterEl?: HTMLElement;
  private progressEl?: HTMLElement;
  private bars: HTMLElement[] = [];
  private barLevels = new Array<number>(BAR_COUNT).fill(0);
  private reduced = false;
  private mq?: MediaQueryList;

  private angle = 0;
  private omega = 0;
  private progress = 0;
  private raf = 0;
  private lastT = 0;

  private dragging = false;
  private pointerId = -1;
  private lastPA = 0;
  private pendingDelta = 0;

  private ctx?: AudioContext;
  private master?: GainNode;
  private analyser?: AnalyserNode;
  private noiseBuf?: AudioBuffer;
  private crackle?: AudioBufferSourceNode;
  private crackleGain?: GainNode;
  private scratch?: AudioBufferSourceNode;
  private scratchGain?: GainNode;
  private scratchFilter?: BiquadFilterNode;
  private nextTime = 0;
  private step = 0;
  private freq?: Uint8Array<ArrayBuffer>;
  private suspended = false;

  private readonly onVis = () => {
    if (document.hidden && this.playing() && !this.sOn()) this.playing.set(false);
  };

  constructor() {
    effect(() => {
      if (this.spAuth.connected()) untracked(() => void this.sp.init(this.volume() / 100));
    });
    effect(() => {
      if (this.sOn()) {
        untracked(() => {
          if (this.playlists().length || this.tracks().length) this.load.set('ready');
          else void this.loadSources();
        });
      }
    });
    effect(() => {
      const t = this.sp.track();
      if (this.sOn()) untracked(() => this.st.spotifyTrack.set(t));
    });
    effect(() => {
      this.sp.tick();
      if (this.sOn()) {
        const paused = this.sp.paused();
        untracked(() => {
          this.playing.set(!paused);
          this.startLoop();
        });
      }
    });
    afterNextRender(() => {
      const el = this.host.nativeElement;
      this.spinEl = el.querySelector('.spin') as HTMLElement;
      this.platterEl = el.querySelector('.platter') as HTMLElement;
      this.progressEl = el.querySelector('.progress') as HTMLElement;
      this.flyerEl = el.querySelector('.flyer') as HTMLElement;
      this.bars = Array.from(el.querySelectorAll<HTMLElement>('.ebar'));
      this.mq = matchMedia('(prefers-reduced-motion: reduce)');
      this.reduced = this.mq.matches;
      document.addEventListener('visibilitychange', this.onVis);
      this.progress = this.sOn() ? 0 : this.st.demoProgress();
      this.startLoop();
    });
  }

  ngOnDestroy(): void {
    // El player de Spotify es global: no se destruye. El sintetizador se pausa y se guarda su posición.
    if (!this.sOn()) this.st.saveDemo(this.progress);
    cancelAnimationFrame(this.raf);
    this.timers.forEach(clearTimeout);
    document.removeEventListener('visibilitychange', this.onVis);
    for (const s of [this.crackle, this.scratch]) {
      try { s?.stop(); } catch { /* ya detenido */ }
    }
    this.master?.disconnect();
    this.analyser?.disconnect();
    void this.ctx?.close().catch(() => undefined);
    this.ctx = undefined;
  }

  protected async loadSources(): Promise<void> {
    this.load.set('loading');
    const [pl, tr] = await Promise.allSettled([this.spApi.playlists(), this.spApi.topTracks()]);
    if (pl.status === 'fulfilled') this.playlists.set(pl.value.items.filter((p): p is SpotifyPlaylist => !!p));
    if (tr.status === 'fulfilled') this.tracks.set(tr.value.items);
    if (pl.status === 'rejected' && tr.status === 'rejected') {
      this.load.set('error');
      this.sp.notice.set(t('No se pudo cargar tu música de Spotify.', 'Couldn’t load your Spotify music.'));
    } else {
      this.load.set('ready');
    }
  }

  // ---- Estante de discos ----
  protected setTab(v: Tab): void {
    this.tab.set(v);
  }

  protected onQuery(e: Event): void {
    this.query.set((e.target as HTMLInputElement).value);
  }

  protected coverBg(it: CrateItem): string {
    return 'radial-gradient(circle at 35% 30%, ' + it.color + ', ' + it.ring + ')';
  }

  protected setFocus(key: string): void {
    this.focusKey.set(key);
  }

  protected move(dir: number): void {
    const list = this.items();
    if (list.length === 0) return;
    const i = Math.max(0, Math.min(list.length - 1, this.focusedIndex() + dir));
    this.focusKey.set(list[i].key);
    this.scrollTo(i);
  }

  private scrollTo(i: number): void {
    const el = this.host.nativeElement.querySelector<HTMLElement>('#crate-' + i);
    el?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: this.mq?.matches ? 'auto' : 'smooth' });
  }

  protected onCrateKey(e: KeyboardEvent): void {
    const list = this.items();
    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        this.move(1);
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        this.move(-1);
        break;
      case 'Home':
        this.move(-list.length);
        break;
      case 'End':
        this.move(list.length);
        break;
      case 'Enter':
      case ' ': {
        const f = this.focused();
        if (f) this.play(f);
        break;
      }
      default:
        return;
    }
    e.preventDefault();
  }

  private touchX = 0;
  protected swipeStart(e: TouchEvent): void {
    this.touchX = e.changedTouches[0]?.clientX ?? 0;
  }
  protected swipeEnd(e: TouchEvent): void {
    const dx = (e.changedTouches[0]?.clientX ?? 0) - this.touchX;
    if (Math.abs(dx) > 40) this.move(dx < 0 ? 1 : -1);
  }

  /** Elige el disco: la portada viaja al plato, el disco anterior sale y la aguja sube y baja. */
  protected play(item: CrateItem): void {
    this.focusKey.set(item.key);
    if (this.swapping()) return;
    if (this.sOn()) this.sp.activate();
    else this.ensureAudio();

    const commit = () => {
      if (item.kind === 'demo') {
        this.selectDisc(item.discId);
        if (!this.playing()) this.playing.set(true);
        this.startLoop();
      } else {
        this.selected.set(item.key);
        void this.playSelected();
      }
    };

    const idx = this.items().findIndex((i) => i.key === item.key);
    const root = this.host.nativeElement;
    const src = root.querySelector<HTMLElement>('#crate-' + idx + ' .cover');
    const deck = root.querySelector<HTMLElement>('.deck');
    const label = root.querySelector<HTMLElement>('.label');
    const fly = this.flyerEl;
    if (this.mq?.matches || !src || !deck || !label || !fly || typeof fly.animate !== 'function') {
      commit();
      return;
    }

    const d = deck.getBoundingClientRect();
    const s = src.getBoundingClientRect();
    const l = label.getBoundingClientRect();
    fly.style.width = s.width + 'px';
    fly.style.height = s.height + 'px';
    fly.style.background = item.cover ? 'url("' + item.cover + '") center / cover' : this.coverBg(item);
    const x0 = s.left - d.left;
    const y0 = s.top - d.top;
    const k = l.width / s.width;
    const x1 = l.left + l.width / 2 - d.left - (s.width * k) / 2;
    const y1 = l.top + l.height / 2 - d.top - (s.height * k) / 2;
    const ease = 'cubic-bezier(0.23, 1, 0.32, 1)';
    this.swapping.set(true);
    fly.animate(
      [
        { transform: 'translate(' + x0 + 'px,' + y0 + 'px) scale(1) rotate(0deg)', opacity: 1, offset: 0 },
        { opacity: 1, offset: 0.75 },
        { transform: 'translate(' + x1 + 'px,' + y1 + 'px) scale(' + k + ') rotate(180deg)', opacity: 0, offset: 1 },
      ],
      { duration: 500, easing: ease },
    );
    const out = label.animate(
      [{ opacity: 1, transform: 'rotate(0deg)' }, { opacity: 0, transform: 'rotate(40deg)' }],
      { duration: 220, easing: ease, fill: 'forwards' },
    );
    this.later(() => commit(), 250);
    this.later(() => {
      out.cancel();
      this.swapping.set(false);
    }, 560);
  }

  private later(fn: () => void, ms: number): void {
    const t = setTimeout(() => {
      this.timers.delete(t);
      fn();
    }, ms);
    this.timers.add(t);
  }

  private async playSelected(): Promise<void> {
    let v = this.selected();
    if (!v && this.tracks().length > 0) {
      v = 'tr:' + this.tracks()[0].uri;
      this.selected.set(v);
    }
    if (!v) {
      this.sp.notice.set(t('Elige una playlist o una canción para empezar.', 'Pick a playlist or a song to start.'));
      return;
    }
    const uri = v.slice(3);
    await this.sp.play(v.startsWith('pl:') ? { context_uri: uri } : { uris: [uri] });
  }

  protected toggle(): void {
    if (this.sOn()) {
      this.sp.activate();
      if (this.sp.hasTrack()) this.sp.togglePlay();
      else void this.playSelected();
      return;
    }
    this.ensureAudio();
    this.playing.update((p) => !p);
    this.startLoop();
  }

  protected setRpm(v: number): void {
    this.rpm.set(v);
    this.startLoop();
  }

  protected onVolume(e: Event): void {
    this.volume.set(Number((e.target as HTMLInputElement).value));
    this.sp.setVolume(this.volume() / 100);
    this.startLoop();
  }

  protected selectDisc(i: number): void {
    if (i === this.discIdx()) return;
    this.discIdx.set(i);
    this.progress = 0;
    this.st.saveDemo(0);
    this.step = 0;
    this.startLoop();
  }

  // ---- Scratch ----
  protected onDown(e: PointerEvent): void {
    if (this.dragging || (e.pointerType === 'mouse' && e.button !== 0)) return;
    this.ensureAudio();
    this.dragging = true;
    this.pointerId = e.pointerId;
    this.lastPA = this.pointerAngle(e);
    this.pendingDelta = 0;
    this.platterEl?.setPointerCapture(e.pointerId);
    e.preventDefault();
    this.startLoop();
  }

  protected onMove(e: PointerEvent): void {
    if (!this.dragging || e.pointerId !== this.pointerId) return;
    const a = this.pointerAngle(e);
    let d = a - this.lastPA;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    this.lastPA = a;
    this.pendingDelta += d;
    if (this.sOn()) this.sp.seekBy(d * 25); // 360 grados = 9 s
  }

  protected onUp(e: PointerEvent): void {
    if (e.pointerId !== this.pointerId) return;
    this.dragging = false;
    this.pointerId = -1;
    if (this.platterEl?.hasPointerCapture(e.pointerId)) this.platterEl.releasePointerCapture(e.pointerId);
    this.startLoop();
  }

  private pointerAngle(e: PointerEvent): number {
    const r = this.platterEl!.getBoundingClientRect();
    return (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI;
  }

  // ---- Loop ----
  private startLoop(): void {
    if (this.raf || !this.spinEl) return;
    this.lastT = performance.now();
    this.raf = requestAnimationFrame(this.frame);
    if (this.ctx && this.suspended) {
      this.suspended = false;
      void this.ctx.resume();
    }
  }

  private currentRate(): number {
    if (this.reduced && !this.dragging) return this.playing() ? this.rpm() / 33.333 : 0;
    return Math.min(3, Math.abs(this.omega) / BASE_OMEGA);
  }

  private readonly frame = (now: number): void => {
    this.raf = 0;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastT) / 1000));
    this.lastT = now;
    this.reduced = this.mq?.matches ?? false;

    if (this.dragging) {
      const measured = Math.max(-2000, Math.min(2000, this.pendingDelta / dt));
      this.omega += (measured - this.omega) * 0.6;
      this.angle += this.pendingDelta;
      this.pendingDelta = 0;
    } else {
      const target = this.playing() && !this.reduced ? this.rpm() * 6 : 0;
      this.omega += (target - this.omega) * (1 - Math.exp(-dt / 0.7));
      if (target === 0 && Math.abs(this.omega) < 0.5) this.omega = 0;
      this.angle = (this.angle + this.omega * dt) % 360;
    }
    this.spinEl!.style.transform = `rotate(${this.angle.toFixed(2)}deg)`;

    const rate = this.currentRate();
    if (this.sOn()) {
      const dur = this.sp.duration();
      this.progress = dur > 0 ? Math.min(1, this.sp.position() / dur) : 0;
    } else if (this.playing() || this.dragging) {
      this.progress = (this.progress + (dt * (this.dragging ? this.omega / BASE_OMEGA : rate)) / TRACK_SECONDS) % 1;
      if (this.progress < 0) this.progress += 1;
    }
    this.progressEl!.style.transform = `scaleX(${this.progress.toFixed(4)})`;

    this.updateAudio(this.sOn() ? 0 : rate, dt);
    const barsActive = this.updateBars();

    const active = this.dragging || this.playing() || Math.abs(this.omega) > 0.5 || barsActive || rate > 0.05;
    if (active) {
      this.raf = requestAnimationFrame(this.frame);
    } else if (this.ctx && !this.suspended) {
      this.suspended = true;
      void this.ctx.suspend();
    }
  };

  private updateBars(): boolean {
    let any = false;
    if (this.sOn()) {
      // El audio de Spotify (DRM) no es analizable: ondas pseudo-aleatorias solo mientras suena.
      const t = performance.now() / 1000;
      const on = this.playing() && !this.reduced;
      for (let i = 0; i < BAR_COUNT; i++) {
        const v = on ? 0.2 + 0.5 * Math.abs(Math.sin(t * (2.2 + (i % 5) * 0.7) + i)) : 0;
        this.barLevels[i] = v > this.barLevels[i] ? v : this.barLevels[i] * 0.85;
        if (this.barLevels[i] > 0.02) any = true;
        this.bars[i].style.transform = `scaleY(${(0.06 + 0.94 * this.barLevels[i]).toFixed(3)})`;
      }
      return any;
    }
    const live = this.analyser && !this.suspended && this.playing() || (this.analyser && this.currentRate() > 0.05);
    if (live && this.analyser && this.freq) this.analyser.getByteFrequencyData(this.freq);
    for (let i = 0; i < BAR_COUNT; i++) {
      const v = live && this.freq ? Math.pow((this.freq[i + 1] ?? 0) / 255, 1.3) : 0;
      const prev = this.barLevels[i];
      const next = v > prev ? v : prev * 0.88;
      this.barLevels[i] = next;
      if (next > 0.02) any = true;
      this.bars[i].style.transform = `scaleY(${(0.06 + 0.94 * next).toFixed(3)})`;
    }
    return any;
  }

  // ---- Audio ----
  private ensureAudio(): void {
    if (this.sOn()) return;
    if (this.ctx) {
      if (this.suspended) {
        this.suspended = false;
        void this.ctx.resume();
      }
      return;
    }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 64;
    this.analyser.smoothingTimeConstant = 0.6;
    this.freq = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
    this.master.connect(this.analyser);
    this.analyser.connect(ctx.destination);

    // Buffer de ruido con pops esporádicos (crackle)
    const len = ctx.sampleRate * 2;
    const nb = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = nb.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < 0.0008 ? 1 : 0.06);
    this.noiseBuf = nb;
    const white = ctx.createBuffer(1, len, ctx.sampleRate);
    const w = white.getChannelData(0);
    for (let i = 0; i < len; i++) w[i] = Math.random() * 2 - 1;

    this.crackle = ctx.createBufferSource();
    this.crackle.buffer = nb;
    this.crackle.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    this.crackleGain = ctx.createGain();
    this.crackleGain.gain.value = 0;
    this.crackle.connect(hp).connect(this.crackleGain).connect(this.master);
    this.crackle.start();

    this.scratch = ctx.createBufferSource();
    this.scratch.buffer = white;
    this.scratch.loop = true;
    this.scratchFilter = ctx.createBiquadFilter();
    this.scratchFilter.type = 'bandpass';
    this.scratchFilter.Q.value = 2;
    this.scratchGain = ctx.createGain();
    this.scratchGain.gain.value = 0;
    this.scratch.connect(this.scratchFilter).connect(this.scratchGain).connect(this.master);
    this.scratch.start();
    this.nextTime = ctx.currentTime;
  }

  private updateAudio(rate: number, _dt: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || this.suspended) return;
    const now = ctx.currentTime;
    if (this.sOn()) {
      // Nunca dos audios a la vez: silencia el sintetizador.
      this.master.gain.setTargetAtTime(0, now, 0.03);
      return;
    }
    const vol = this.volume() / 100;
    this.master.gain.setTargetAtTime(vol * 0.55 * Math.min(1, rate * 1.6), now, 0.05);
    this.crackle!.playbackRate.setTargetAtTime(Math.max(0.2, rate), now, 0.05);
    this.crackleGain!.gain.setTargetAtTime(rate > 0.05 ? 0.35 : 0, now, 0.1);
    const sc = this.dragging ? Math.min(1, Math.abs(this.omega) / 700) : 0;
    this.scratchGain!.gain.setTargetAtTime(sc * 0.35, now, 0.03);
    this.scratchFilter!.frequency.setTargetAtTime(500 + Math.abs(this.omega) * 3, now, 0.03);

    if (rate < 0.12) {
      this.nextTime = now;
      return;
    }
    if (this.nextTime < now - 0.1) this.nextTime = now;
    const stepDur = 60 / 90 / 2;
    while (this.nextTime < now + 0.15) {
      this.scheduleStep(this.nextTime, rate);
      this.nextTime += stepDur / Math.max(0.25, rate);
      this.step = (this.step + 1) % 32;
    }
  }

  private scheduleStep(t: number, rate: number): void {
    const ctx = this.ctx!;
    const s = this.step;
    const pos = s % 8;
    const p = PROG[Math.floor(s / 8)];
    const tr = DISCS[this.discIdx()].transpose;
    const r = Math.max(0.25, rate);
    const stepLen = 60 / 90 / 2 / r;

    if (pos === 0) {
      for (const n of p.chord) this.tone('triangle', midi(n + tr) * r, t, stepLen * 7, 0.07);
    }
    if (BASS_PATTERN[pos]) {
      this.tone('sine', midi(p.bass + tr) * r, t, stepLen * 1.8, 0.4);
      this.tone('triangle', midi(p.bass + tr) * r * 2, t, stepLen * 0.6, 0.05);
    }
    // hi-hat
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf!;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7000;
    const g = ctx.createGain();
    const acc = pos % 2 === 1 ? 0.5 : 0.25;
    g.gain.setValueAtTime(acc, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05 / r);
    src.connect(hp).connect(g).connect(this.master!);
    src.start(t, Math.random() * 1.5, 0.08);
    src.onended = () => src.disconnect();
  }

  private tone(type: OscillatorType, f: number, t: number, dur: number, vol: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.05);
    o.onended = () => {
      o.disconnect();
      g.disconnect();
    };
  }
}
