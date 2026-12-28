import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, signal, viewChild, viewChildren } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ALBUMS } from '../data-access/albums';

@Component({
  selector: 'app-vinyl-wall',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <section class="my-[var(--space-section)]" aria-labelledby="vw-title">
      <h2 id="vw-title" class="font-display text-[clamp(1.875rem,1.2rem+2.6vw,3.5rem)] text-zinc-50">Carátulas de vinilos</h2>
      <p class="mt-2 max-w-[60ch] text-zinc-300">Pasa el cursor o enfoca una portada para descubrir el disco.</p>

      <ul
        #scroller
        role="list"
        class="wall mt-6 flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain rounded-3xl border border-zinc-800 bg-zinc-950 p-3 md:snap-none md:overflow-hidden"
        aria-label="Carátulas de discos"
        (pointerleave)="leave()"
        (keydown)="onKey($event)"
      >
        @for (r of records; track r.title; let i = $index) {
          <li #panel class="panel relative shrink-0 snap-center overflow-hidden rounded-2xl bg-zinc-900" [class.is-active]="active() === i" [style.--g]="active() === i ? 5 : 1" [attr.data-i]="i" (pointerenter)="hover($event, i)">
            <img [src]="r.photo" [alt]="r.alt" width="800" height="1000" loading="lazy" (error)="imgFail($event)" class="cover absolute inset-0 size-full bg-zinc-900 object-cover" />
            <div class="disc" aria-hidden="true">
              <span class="sheen"></span>
              <span class="label"><span class="hole"></span></span>
            </div>
            <span class="arm" aria-hidden="true"><span class="arm-head"></span></span>
            <div class="absolute inset-0 bg-gradient-to-t from-black/95 via-black/55 to-black/20" aria-hidden="true"></div>

            <div class="t pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between p-5 md:p-7" style="--k: 0" aria-hidden="true">
              <span class="font-display text-4xl leading-none text-zinc-50/90">{{ pad(i + 1) }}<span class="ml-1 text-sm text-zinc-400">/ {{ pad(records.length) }}</span></span>
              <span class="eq" [class.eq-on]="active() === i"><i></i><i></i><i></i><i></i><i></i></span>
            </div>

            <button
              type="button"
              class="absolute inset-0 z-10 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-accent-hover"
              [attr.aria-expanded]="active() === i"
              [attr.aria-label]="r.title + ' de ' + r.artist"
              (focus)="activate(i)"
              (click)="activate(i)"
            ></button>

            <div class="info pointer-events-none absolute inset-x-0 bottom-0 z-20 p-5 md:p-7" [attr.aria-hidden]="active() === i ? null : 'true'">
              <p class="t text-xs font-medium uppercase tracking-[0.2em] text-accent" style="--k: 0">{{ r.genre }} · {{ r.year }}</p>
              <h3 class="t mt-2 font-display text-[clamp(1.5rem,1rem+1.4vw,2.5rem)] leading-tight text-zinc-50" style="--k: 1">{{ r.title }}</h3>
              <p class="t mt-1 text-zinc-200" style="--k: 2">{{ r.artist }}</p>

              <ol class="t mt-4 hidden max-w-[17rem] space-y-1 md:block border-t border-white/10 pt-3 text-sm text-zinc-300" style="--k: 3" aria-label="Lista de pistas">
                @for (t of r.tracks; track t; let n = $index) {
                  <li class="flex items-baseline gap-2">
                    <span class="w-4 text-xs tabular-nums text-accent">{{ n + 1 }}</span>
                    <span class="truncate">{{ t }}</span>
                  </li>
                }
              </ol>

              <ul class="t mt-3 flex flex-wrap gap-1.5 text-[0.7rem] font-medium uppercase tracking-wider text-zinc-200" style="--k: 4" aria-label="Formato">
                <li class="rounded-full border border-white/20 bg-black/30 px-2.5 py-1 backdrop-blur">Vinilo 180 g</li>
                <li class="rounded-full border border-white/20 bg-black/30 px-2.5 py-1 backdrop-blur">33 RPM</li>
                <li class="rounded-full border border-white/20 bg-black/30 px-2.5 py-1 backdrop-blur">{{ r.minutes }} min</li>
              </ul>

              <a
                routerLink="/catalog"
                [queryParams]="{ search: r.search }"
                [attr.tabindex]="active() === i ? 0 : -1"
                class="t pointer-events-auto mt-4 inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-black hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover"
                style="--k: 5"
              >
                Ver en el catálogo <span aria-hidden="true">→</span>
              </a>
            </div>
          </li>
        }
      </ul>

      <div class="mt-4 flex items-center justify-center gap-2 md:hidden" role="group" aria-label="Elegir carátula">
        @for (r of records; track r.title; let i = $index) {
          <button
            type="button"
            class="dot"
            [class.dot-on]="active() === i"
            [attr.aria-label]="'Ver ' + r.title"
            [attr.aria-current]="active() === i ? 'true' : null"
            (click)="goTo(i)"
          ></button>
        }
      </div>
      <p class="mt-2 text-center text-xs text-zinc-400 md:hidden" aria-hidden="true">Desliza para ver más discos →</p>
    </section>
  `,
  styles: `
    :host { --ease-out: cubic-bezier(0.23, 1, 0.32, 1); }
    .wall { scrollbar-width: thin; scrollbar-color: #3f3f46 transparent; scroll-padding-inline: 0.75rem; }
    .panel { flex: 0 0 78%; height: clamp(24rem, 70svh, 30rem); }
    .disc, .t, .cover { will-change: transform, opacity; }
    .disc {
      position: absolute; top: 50%; right: 4%; width: min(62%, 20rem); aspect-ratio: 1; margin-top: calc(min(62%, 20rem) / -2);
      border-radius: 9999px; opacity: 0; transform: translateX(-45%) rotate(-40deg);
      background: repeating-radial-gradient(circle at center, #0a0a0a 0 2px, #1a1a1a 2px 4px);
      box-shadow: 0 10px 40px rgba(0, 0, 0, 0.6);
      transition: transform 600ms var(--ease-out), opacity 450ms var(--ease-out);
    }
    .sheen { position: absolute; inset: 0; border-radius: 9999px; background: conic-gradient(from 20deg, transparent 0 10%, rgba(255,255,255,.14) 16%, transparent 24% 60%, rgba(255,255,255,.1) 66%, transparent 74%); }
    .label { position: absolute; inset: 35%; border-radius: 9999px; background: radial-gradient(circle at 30% 30%, #2bd96a, #1db954 60%, #14833b); box-shadow: 0 0 0 4px #0a0a0a; display: grid; place-items: center; }
    .hole { width: 12%; aspect-ratio: 1; border-radius: 9999px; background: #0a0a0a; }
    .is-active .disc { animation: spin 3.2s linear 700ms infinite; }
    @keyframes spin { to { transform: translateX(0) rotate(385deg); } }
    .arm {
      position: absolute; top: 9%; right: 3%; z-index: 5; width: 5px; height: 38%; border-radius: 9999px;
      background: linear-gradient(#d4d4d8, #71717a); transform-origin: 50% 0; transform: rotate(-35deg); opacity: 0;
      box-shadow: 0 4px 10px rgba(0,0,0,.5); transition: transform 700ms var(--ease-out) 350ms, opacity 400ms var(--ease-out) 350ms;
    }
    .arm::before { content: ''; position: absolute; top: -9px; left: -9px; width: 23px; height: 23px; border-radius: 9999px; background: #27272a; border: 2px solid #52525b; }
    .arm-head { position: absolute; bottom: -10px; left: -5px; width: 15px; height: 20px; border-radius: 3px; background: #e4e4e7; transform: rotate(8deg); }
    .is-active .arm { opacity: 1; transform: rotate(18deg); }
    .eq { display: inline-flex; align-items: flex-end; gap: 3px; height: 1.75rem; }
    .eq i { width: 4px; height: 20%; border-radius: 2px; background: #1db954; transform-origin: bottom; }
    .eq-on i { animation: bounce 900ms ease-in-out infinite alternate; }
    .eq-on i:nth-child(2) { animation-duration: 650ms; animation-delay: -200ms; }
    .eq-on i:nth-child(3) { animation-duration: 1100ms; animation-delay: -400ms; }
    .eq-on i:nth-child(4) { animation-duration: 750ms; animation-delay: -100ms; }
    .eq-on i:nth-child(5) { animation-duration: 950ms; animation-delay: -300ms; }
    @keyframes bounce { from { height: 15%; } to { height: 100%; } }
    .t { opacity: 0; transform: translateY(14px); transition: opacity 450ms var(--ease-out), transform 450ms var(--ease-out); }
    .is-active .disc { opacity: 1; transform: translateX(0) rotate(25deg); }
    .is-active .t { opacity: 1; transform: none; transition-delay: calc(150ms + var(--k) * 60ms); }
    .is-active { outline: 0; }
    .dot { position: relative; width: 8px; height: 8px; border-radius: 9999px; background: #52525b; transition: width 300ms var(--ease-out), background-color 300ms var(--ease-out); }
    .dot::after { content: ''; position: absolute; inset: -18px -6px; } /* área táctil de 44px */
    .dot-on { width: 24px; background: #1db954; }
    @media (max-width: 767px) {
      .panel { flex-basis: 84%; height: clamp(26rem, 68svh, 32rem); }
      .disc { top: 24%; right: 6%; width: 46%; margin-top: -23%; }
      .arm { top: 6%; height: 26%; right: 4%; }
      .is-active .arm { transform: rotate(16deg); }
      .info { padding-bottom: 1.25rem; }
      .info a { width: 100%; justify-content: center; min-height: 2.75rem; }
    }
    @media (min-width: 768px) {
      .panel { flex: var(--g, 1) 1 0; min-width: 0; height: clamp(26rem, 42vw, 38rem); transition: flex-grow 600ms var(--ease-out); }
      .info { min-width: 18rem; }
    }
    @media (prefers-reduced-motion: reduce) {
      .panel, .disc, .t { transition: opacity 150ms ease-out; transition-delay: 0ms !important; }
      .disc, .is-active .disc { transform: none; animation: none; }
      .arm, .is-active .arm { transition: opacity 150ms ease-out; transform: rotate(18deg); }
      .eq-on i { animation: none; height: 60%; }
      .t, .is-active .t { transform: none; }
    }
  `,
})
export class VinylWall {
  private readonly destroyRef = inject(DestroyRef);
  private readonly scroller = viewChild.required<ElementRef<HTMLElement>>('scroller');
  private readonly panels = viewChildren<ElementRef<HTMLElement>>('panel');

  protected readonly active = signal(0);

  protected readonly records = ALBUMS;

  constructor() {
    afterNextRender(() => {
      if (typeof IntersectionObserver === 'undefined') return;
      const mobile = matchMedia('(max-width: 767px)');
      const io = new IntersectionObserver(
        (entries) => {
          if (!mobile.matches) return;
          for (const e of entries) {
            if (e.isIntersecting) this.active.set(Number((e.target as HTMLElement).dataset['i']));
          }
        },
        { root: this.scroller().nativeElement, threshold: 0.7 },
      );
      this.panels().forEach((p) => io.observe(p.nativeElement));
      this.destroyRef.onDestroy(() => io.disconnect());
    });
  }

  protected pad(n: number): string {
    return String(n).padStart(2, '0');
  }

  protected goTo(i: number): void {
    this.active.set(i);
    this.panels()[i]?.nativeElement.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }

  protected activate(i: number): void {
    this.active.set(i);
  }

  protected hover(e: PointerEvent, i: number): void {
    if (e.pointerType === 'mouse' && matchMedia('(hover: hover) and (pointer: fine)').matches) this.active.set(i);
  }

  protected leave(): void {
    if (matchMedia('(hover: hover) and (pointer: fine)').matches && !this.scroller().nativeElement.contains(document.activeElement)) this.active.set(0);
  }

  protected onKey(e: KeyboardEvent): void {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const n = this.records.length;
    const i = (this.active() + (e.key === 'ArrowRight' ? 1 : n - 1)) % n;
    e.preventDefault();
    this.active.set(i);
    this.panels()[i].nativeElement.querySelector('button')?.focus({ preventScroll: false });
  }

  protected imgFail(e: Event): void {
    (e.target as HTMLImageElement).style.display = 'none';
  }
}
