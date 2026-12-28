import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AlbumCoversService } from '../../../core/spotify/album-covers.service';
import { t } from '../../../core/i18n/i18n';
import { ALBUMS } from '../data-access/albums';

/** Galería horizontal: cambia sola cada 3s (o al pasar el cursor/tocar) expandiendo una carátula y encogiendo las demás. */
@Component({
  selector: 'app-album-cascade',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <section class="my-[var(--space-section)]" aria-labelledby="ac-title">
      <h2 id="ac-title" class="font-display text-[clamp(1.875rem,1.2rem+2.6vw,3.5rem)] text-zinc-50">{{ t('Álbumes', 'Albums') }}</h2>
      <div class="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p class="text-zinc-300">{{ t('Pasa el cursor o toca una portada para ver el equipo con el que suena.', 'Hover or tap a cover to see the gear behind its sound.') }}</p>
        @if (canAnimate()) {
          <button type="button" class="min-h-11 rounded-full border border-zinc-700 px-4 text-sm text-zinc-200 hover:border-accent" (click)="playing.set(!playing())">
            {{ playing() ? t('Pausar rotación', 'Pause rotation') : t('Reanudar rotación', 'Resume rotation') }}
          </button>
        }
      </div>

      <ul #rail class="rail mt-6" [attr.aria-label]="t('Álbumes', 'Albums')"
        (pointerenter)="$event.pointerType === 'mouse' && hovering.set(true)" (pointerleave)="hovering.set(false)"
        (pointerdown)="$event.pointerType !== 'mouse' && playing.set(false)"
        (focusin)="focused.set(true)" (focusout)="focused.set(false)">
        @for (a of albums; track a.title; let i = $index) {
          <li class="panel" [class.active]="active() === i" (pointerenter)="$event.pointerType === 'mouse' && active.set(i)">
            <button type="button" (click)="choose(i)" (focus)="select(i)" [attr.aria-expanded]="active() === i" [attr.aria-label]="a.title + t(' de ', ' by ') + a.artist">
              @if (covers(); as list) {
                <img [src]="list[i]?.imageUrl || fallback(a.photo)" alt="" loading="lazy" decoding="async" />
              }
              <span class="caption" aria-hidden="true">
                <strong>{{ a.title }}</strong>
                <span>{{ a.artist }}</span>
                @if (covers()?.[i]?.imageUrl) {
                  <span class="credit">{{ t('Portada: Spotify', 'Cover: Spotify') }}</span>
                }
              </span>
            </button>
            @if (active() === i) {
              <a routerLink="/catalog" [queryParams]="{ search: a.search }" class="go" [attr.aria-label]="t('Ver álbum ', 'View album ') + a.title">{{ t('Ver álbum', 'View album') }} <span aria-hidden="true">→</span></a>
            }
          </li>
        }
      </ul>
    </section>
  `,
  styles: `
    .rail { container-type: inline-size; display: flex; gap: 0.5rem; height: clamp(18rem, 38vw, 26rem); overflow-x: auto; overflow-y: hidden; scrollbar-width: thin; scrollbar-color: #3f3f46 transparent; }
    /* --open: ancho final de la expandida (~65%, tope 42rem porque las portadas de Spotify vienen a 640px),
       dejando 3.25rem a cada una de las otras 9. La imagen y el texto usan ese ancho fijo: durante la
       transición solo se destapan, no se reescalan ni se recolocan. */
    .panel { --open: min(42rem, (100cqi - 4.5rem) * 0.65, 100cqi - 33.75rem); position: relative; flex: 1 1 0px; min-width: 3.25rem; border-radius: 0.9rem; overflow: clip; }
    /* Base fija frente a flex-grow: la suma se mantiene constante y las no implicadas no cambian de ancho. */
    .panel.active { flex: 0 0 var(--open); }
    .panel > button { position: relative; display: block; width: 100%; height: 100%; }
    .panel > button { background: #27272a; }
    /* El panel recorta: el foco se dibuja por dentro y por encima de la imagen. */
    .panel > button:focus-visible::after { content: ''; position: absolute; inset: 0; border: 3px solid var(--color-accent-hover); border-radius: inherit; }
    .panel > button { border-radius: inherit; }
    img { position: absolute; top: 0; left: 50%; width: var(--open); max-width: none; height: 100%; object-fit: cover; transform: translateX(-50%); }
    .caption {
      position: absolute; bottom: 0; left: 50%; width: var(--open); transform: translateX(-50%);
      display: flex; flex-direction: column; gap: 0.15rem;
      padding: 3rem 0.9rem 0.8rem; font-size: 0.8rem; color: #e4e4e7;
      background: linear-gradient(transparent, rgb(0 0 0 / 0.75) 2.75rem, rgb(0 0 0 / 0.92));
      opacity: 0;
    }
    .caption > * { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .caption strong { font-size: 0.95rem; }
    .credit { font-size: 0.65rem; color: #a1a1aa; }
    .panel.active .caption { opacity: 1; }
    .go {
      position: absolute; top: 0.75rem; right: 0.75rem; z-index: 1;
      display: inline-flex; align-items: center; gap: 0.3em; min-height: 2.75rem; white-space: nowrap;
      border-radius: 9999px; background: rgb(0 0 0 / 0.7);
      padding: 0 1rem; font-size: 0.8rem; font-weight: 600; color: #fafafa;
    }
    .go:hover, .go:focus-visible { background: var(--color-accent, #1db954); color: #09090b; }
    /* Sin sitio para 9 tiras de 52px: la galería se desplaza en horizontal. */
    @container (max-width: 50rem) {
      .panel { --open: min(20rem, 100cqi - 4rem); flex: 0 0 3.25rem; }
      .panel.active { flex-basis: var(--open); }
    }
    @media (prefers-reduced-motion: no-preference) {
      .panel { transition: flex-grow 450ms cubic-bezier(0.22, 1, 0.36, 1), flex-basis 450ms cubic-bezier(0.22, 1, 0.36, 1); }
      .caption { transition: opacity 250ms; }
      .go { animation: go-in 200ms ease-out 200ms backwards; }
      @keyframes go-in { from { opacity: 0; } }
    }
  `,
})
export class AlbumCascade {
  protected readonly t = t;
  private readonly destroyRef = inject(DestroyRef);
  private readonly spotify = inject(AlbumCoversService);
  private readonly rail = viewChild.required<ElementRef<HTMLUListElement>>('rail');
  protected readonly albums = ALBUMS;
  protected readonly active = signal(0);
  /** La rotación automática se detiene con el botón, al tocar, y mientras haya cursor o foco encima. */
  protected readonly playing = signal(true);
  protected readonly hovering = signal(false);
  protected readonly focused = signal(false);
  protected readonly canAnimate = signal(false);
  /** Arte de tapa por índice; null = aún cargando (no se muestra nada), imageUrl null = foto de respaldo. */
  protected readonly covers = signal<{ imageUrl: string | null; spotifyUrl: string | null }[] | null>(null);

  constructor() {
    this.spotify.getCovers(this.albums.map(({ title, artist }) => ({ title, artist }))).subscribe({
      next: ({ covers }) => this.covers.set(covers),
      error: () => this.covers.set([]), // sin conexión o sin credenciales de Spotify: fotos de respaldo
    });

    afterNextRender(() => {
      if (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      this.canAnimate.set(true);
      const id = setInterval(() => {
        if (!this.playing() || this.hovering() || this.focused()) return;
        this.select((this.active() + 1) % this.albums.length);
      }, 3000);
      this.destroyRef.onDestroy(() => clearInterval(id));
    });
  }

  protected fallback(photo: string): string {
    return photo.replace('w=1400&h=1750', 'w=720&h=900');
  }

  protected choose(i: number): void {
    this.playing.set(false);
    this.select(i);
  }

  /** Activa una portada y, si la galería se desplaza, la trae a la vista sin mover la página. */
  protected select(i: number): void {
    this.active.set(i);
    const rail = this.rail().nativeElement;
    if (rail.scrollWidth <= rail.clientWidth) return;
    // min-width no cambia durante la transición (el ancho medido sí): 3.25rem + 0.5rem de hueco.
    const strip = parseFloat(getComputedStyle(rail.children[i]).minWidth) + 8;
    rail.scrollTo({ left: i * strip - 32, behavior: this.canAnimate() ? 'smooth' : 'auto' });
  }
}
