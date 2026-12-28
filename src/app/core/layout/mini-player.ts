import { t } from '../i18n/i18n';
import { ChangeDetectionStrategy, Component, Injectable, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { SpotifyPlayer } from '../../features/home/data-access/spotify-player';

/** Visibilidad del mini reproductor: hay pista de Spotify y no estamos en la home. */
@Injectable({ providedIn: 'root' })
export class MiniPlayerState {
  private readonly router = inject(Router);
  readonly sp = inject(SpotifyPlayer);
  private readonly url = toSignal(
    this.router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd), map((e) => e.urlAfterRedirects)),
    { initialValue: this.router.url },
  );
  readonly onHome = computed(() => this.url().split(/[?#]/)[0] === '/');
  readonly visible = computed(() => !this.onHome() && this.sp.track() !== null);
}

@Component({
  selector: 'app-mini-player',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'mini-host' },
  template: `
    <div class="pointer-events-none fixed inset-x-0 bottom-0 z-40 overflow-hidden pt-6">
    <div class="mini-bar" [class.shown]="state.visible()" [attr.inert]="state.visible() ? null : ''">
      <div class="page-container pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <section class="flex min-w-0 items-center gap-3 rounded-xl border border-zinc-700 bg-zinc-900/95 p-2 shadow-2xl backdrop-blur-sm" [attr.aria-label]="t('Reproductor de Spotify', 'Spotify player')">
          <div class="size-11 shrink-0 overflow-hidden rounded-md bg-zinc-800">
            @if (state.sp.track()?.cover; as src) { <img [src]="src" alt="" class="size-full object-cover" /> }
          </div>
          <div class="min-w-0 flex-1" aria-live="polite">
            <p class="truncate text-sm font-semibold text-zinc-50">{{ state.sp.track()?.title }}</p>
            <p class="truncate text-xs text-zinc-300">{{ state.sp.track()?.artist }}</p>
          </div>
          <button type="button" class="mbtn" [attr.aria-label]="t('Pista anterior', 'Previous track')" (click)="state.sp.previousTrack()">
            <svg viewBox="0 0 24 24" class="size-5" fill="currentColor" aria-hidden="true"><path d="M6 5h2v14H6zM20 5.5v13a.8.8 0 0 1-1.25.66L9.5 12.66a.8.8 0 0 1 0-1.32l9.25-6.5A.8.8 0 0 1 20 5.5z" /></svg>
          </button>
          <button type="button" class="mbtn bg-accent text-black hover:bg-accent-hover" [attr.aria-label]="state.sp.paused() ? t('Reproducir', 'Play') : t('Pausar', 'Pause')" (click)="state.sp.togglePlay()">
            @if (state.sp.paused()) {
              <svg viewBox="0 0 24 24" class="size-5" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10-6.5a1 1 0 0 0 0-1.72l-10-6.5A1 1 0 0 0 8 5.5z" /></svg>
            } @else {
              <svg viewBox="0 0 24 24" class="size-5" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
            }
          </button>
          <button type="button" class="mbtn" [attr.aria-label]="t('Pista siguiente', 'Next track')" (click)="state.sp.nextTrack()">
            <svg viewBox="0 0 24 24" class="size-5" fill="currentColor" aria-hidden="true"><path d="M16 5h2v14h-2zM4 5.5v13a.8.8 0 0 0 1.25.66l9.25-6.5a.8.8 0 0 0 0-1.32l-9.25-6.5A.8.8 0 0 0 4 5.5z" /></svg>
          </button>
          <a routerLink="/" class="inline-flex min-h-11 shrink-0 items-center rounded-full border border-zinc-600 px-3 text-xs font-semibold text-zinc-100 hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover">{{ t('Ir al tocadiscos', 'Go to turntable') }}</a>
        </section>
      </div>
    </div>
    </div>
  `,
  styles: `
    .mini-bar { transform: translateY(100%); opacity: 0; pointer-events: none; transition: transform 280ms cubic-bezier(0.23, 1, 0.32, 1), opacity 200ms ease-out; }
    .mini-bar.shown { transform: none; opacity: 1; pointer-events: auto; }
    .mbtn { display: grid; place-items: center; width: 2.75rem; height: 2.75rem; flex-shrink: 0; border-radius: 9999px; border: 1px solid #52525b; color: #f4f4f5; }
    .mbtn:hover { border-color: #1db954; }
    .mbtn:focus-visible { outline: 2px solid #1ed760; outline-offset: 2px; }
    @media (prefers-reduced-motion: reduce) { .mini-bar { transform: none; transition: opacity 150ms linear; } }
  `,
})
export class MiniPlayer {
  protected readonly t = t;
  protected readonly state = inject(MiniPlayerState);
}
