import { afterNextRender, ChangeDetectionStrategy, Component, DestroyRef, effect, ElementRef, inject, input, untracked } from '@angular/core';
import { AuthStatus, baseLevel, decayLevel, peakFor } from './auth-visual.logic';

const COUNT = 28;
const BARS = Array.from({ length: COUNT }, (_, i) => i);
const WORDS = ['Tu', 'música,', 'tu', 'ritmo.'];
const WAVE = 'M0 30 Q 12 4 25 30 T 50 30 T 75 30 T 100 30 T 125 30 T 150 30 T 175 30 T 200 30 T 225 30 T 250 30 T 275 30 T 300 30 T 325 30 T 350 30 T 375 30 T 400 30';

@Component({
  selector: 'app-auth-shell',
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; }
    .vbar { transform-origin: bottom; transform: scaleY(0.2); position: relative; will-change: transform; }
    .vbar::after { content: ''; position: absolute; inset: 0; border-radius: inherit; background: #f87171; opacity: 0; transition: opacity 200ms cubic-bezier(0.23, 1, 0.32, 1); }
    .err .vbar::after { opacity: 1; }
    .photo { will-change: transform; }
    .wave-line { stroke-dasharray: 1; stroke-dashoffset: calc(1 - var(--p, 0)); transition: stroke-dashoffset 700ms cubic-bezier(0.23, 1, 0.32, 1); }
    .playhead { transform: translateX(calc((var(--p, 0) - 1) * 100%)); transition: transform 700ms cubic-bezier(0.23, 1, 0.32, 1); }
    .word { display: inline-block; opacity: 0; animation: word-in 600ms cubic-bezier(0.23, 1, 0.32, 1) forwards; animation-delay: calc(150ms + var(--w) * 110ms); }
    .flash { opacity: 0; background: radial-gradient(circle at 50% 70%, rgba(29, 185, 84, 0.85), rgba(29, 185, 84, 0) 65%); }
    .wipe { transform: translateX(-101%); background: #1db954; }
    .ok .flash { animation: flash 900ms cubic-bezier(0.77, 0, 0.175, 1) both; }
    .ok .wipe { animation: wipe 900ms cubic-bezier(0.77, 0, 0.175, 1) both; }
    @keyframes word-in { from { opacity: 0; transform: translateY(0.6em); } to { opacity: 1; transform: translateY(0); } }
    @keyframes flash { 0% { opacity: 0; } 35% { opacity: 1; } 100% { opacity: 0.2; } }
    @keyframes wipe { 0%, 55% { transform: translateX(-101%); } 100% { transform: translateX(0); } }
    @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
    @media (prefers-reduced-motion: reduce) {
      .word { animation: fade-in 300ms linear forwards; animation-delay: 0s; transform: none; }
      .wave-line, .playhead, .vbar::after { transition: none; }
      .ok .wipe { animation: none; display: none; }
      .ok .flash { animation: fade-in 300ms linear both; opacity: 0.5; }
    }
  `,
  template: `
    <div class="mx-auto grid min-h-[max(28rem,calc(100dvh-16.5rem))] max-w-[min(100%,84rem)] overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 lg:grid-cols-2" [class.ok]="status() === 'success'" [class.err]="status() === 'error'">
      <aside #aside class="relative hidden overflow-hidden lg:block" aria-hidden="true">
        <img #photo class="photo absolute -inset-4 h-[calc(100%+2rem)] w-[calc(100%+2rem)] max-w-none object-cover" src="https://images.unsplash.com/photo-1511379938547-c1f69419868d?auto=format&fit=crop&w=1200&q=70" alt="" />
        <div class="absolute inset-0 bg-gradient-to-t from-black via-black/70 to-black/30"></div>
        <div class="flash pointer-events-none absolute inset-0"></div>
        <div class="relative flex h-full flex-col justify-end gap-6 p-10">
          <div class="flex h-24 items-end gap-1">
            @for (i of bars; track i) { <span class="vbar block h-full w-1.5 flex-1 rounded-full bg-accent" [attr.data-i]="i"></span> }
          </div>
          <div class="relative h-14 overflow-hidden" [style.--p]="progress() / 100">
            <svg class="absolute inset-0 h-full w-full" viewBox="0 0 400 60" preserveAspectRatio="none" fill="none">
              <path [attr.d]="wave" stroke="#52525b" stroke-width="2" vector-effect="non-scaling-stroke" />
              <path class="wave-line" [attr.d]="wave" pathLength="1" stroke="#1db954" stroke-width="2.5" stroke-linecap="round" vector-effect="non-scaling-stroke" />
            </svg>
            <div class="playhead absolute inset-y-0 w-full"><span class="absolute inset-y-0 right-0 w-0.5 bg-accent shadow-[0_0_8px_#1db954]"></span></div>
          </div>
          <p class="font-display text-4xl leading-tight text-white">
            @for (w of words; track $index) { <span class="word" [style.--w]="$index">{{ w }}&nbsp;</span> }
          </p>
          <ul class="space-y-2 text-zinc-200">
            <li class="flex gap-2"><span class="text-accent">✓</span> Envío gratis desde 50 €</li>
            <li class="flex gap-2"><span class="text-accent">✓</span> Historial y seguimiento de pedidos</li>
            <li class="flex gap-2"><span class="text-accent">✓</span> Ofertas exclusivas para miembros</li>
          </ul>
        </div>
        <div class="wipe pointer-events-none absolute inset-0"></div>
      </aside>
      <section class="flex min-w-0 flex-col">
        <div class="flex h-10 items-end gap-0.5 overflow-hidden px-6 pt-2 lg:hidden" aria-hidden="true">
          @for (i of bars; track i) { <span class="vbar block h-full min-w-0 flex-1 rounded-full bg-accent" [attr.data-i]="i"></span> }
        </div>
        <div class="flex flex-1 flex-col justify-center p-6 sm:p-10">
          <div class="auth-stagger mx-auto w-full max-w-sm">
            <h1 class="font-display text-3xl tracking-tight" style="--i:0">{{ heading() }}</h1>
            <ng-content />
          </div>
        </div>
      </section>
      <p class="sr-only" aria-live="polite">{{ status() === 'success' ? 'Listo, redirigiendo' : status() === 'error' ? 'Ha ocurrido un error' : '' }}</p>
    </div>
  `,
})
export class AuthShell {
  readonly heading = input.required<string>();
  /** 0-100 */
  readonly progress = input(0);
  /** 0-1 typing intensity */
  readonly intensity = input(0.4);
  /** increments on every keystroke */
  readonly pulse = input(0);
  /** 0-4 password strength, null on login */
  readonly strength = input<number | null>(null);
  readonly status = input<AuthStatus>('idle');

  protected readonly bars = BARS;
  protected readonly words = WORDS;
  protected readonly wave = WAVE;

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly levels = new Float32Array(COUNT).fill(0.2);
  private els: HTMLElement[][] = [];
  private raf = 0;
  private last = 0;
  private statusAt = 0;
  private reduced = false;
  private ready = false;
  private px = 0;
  private py = 0;
  private cx = 0;
  private cy = 0;
  private cleanup: (() => void)[] = [];

  constructor() {
    afterNextRender(() => this.setup());
    inject(DestroyRef).onDestroy(() => this.teardown());

    effect(() => {
      const p = this.pulse();
      const i = this.intensity();
      if (!this.ready || p === 0) return;
      for (let b = 0; b < COUNT; b++) this.levels[b] = Math.max(this.levels[b], peakFor(b, p, i));
      this.kick();
    });
    effect(() => {
      this.status();
      this.progress();
      this.strength();
      this.statusAt = performance.now();
      if (!this.ready) return;
      untracked(() => this.kick());
    });
  }

  private setup(): void {
    const q = this.host.querySelectorAll<HTMLElement>('.vbar');
    this.els = Array.from({ length: COUNT }, () => []);
    q.forEach((el) => this.els[Number(el.dataset['i'])].push(el));
    const rm = matchMedia('(prefers-reduced-motion: reduce)');
    this.reduced = rm.matches;
    const onRm = () => { this.reduced = rm.matches; this.kick(); };
    rm.addEventListener('change', onRm);
    const onVis = () => { if (document.hidden) this.stop(); else this.kick(); };
    document.addEventListener('visibilitychange', onVis);
    this.cleanup.push(() => rm.removeEventListener('change', onRm), () => document.removeEventListener('visibilitychange', onVis));

    const fine = matchMedia('(hover: hover) and (pointer: fine)');
    const aside = this.host.querySelector<HTMLElement>('aside');
    if (aside && fine.matches) {
      const move = (e: PointerEvent) => {
        const r = aside.getBoundingClientRect();
        this.px = ((e.clientX - r.left) / r.width - 0.5) * 24;
        this.py = ((e.clientY - r.top) / r.height - 0.5) * 24;
        this.kick();
      };
      const leave = () => { this.px = 0; this.py = 0; this.kick(); };
      aside.addEventListener('pointermove', move);
      aside.addEventListener('pointerleave', leave);
      this.cleanup.push(() => aside.removeEventListener('pointermove', move), () => aside.removeEventListener('pointerleave', leave));
    }
    this.ready = true;
    this.statusAt = performance.now();
    this.kick();
  }

  /** Start the loop if not running (or render once when reduced motion). */
  private kick(): void {
    if (!this.ready || document.hidden) return;
    if (this.reduced) {
      this.renderStatic();
      return;
    }
    if (this.raf) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame((t) => this.frame(t));
  }

  private stop(): void {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private frame(t: number): void {
    this.raf = 0;
    const dt = Math.min(t - this.last, 64);
    this.last = t;
    const st = this.status();
    const strength = this.strength();
    const since = t - this.statusAt;
    for (let i = 0; i < COUNT; i++) {
      let v = this.levels[i];
      if (st === 'success') {
        v += (1 - v) * Math.min(1, dt / 110);
      } else if (st === 'error') {
        const glitch = since < 450 ? 0.14 * Math.abs(Math.sin(t * 0.04 + i * 2.9)) : 0;
        v += (0.05 + glitch - v) * Math.min(1, dt / 90);
      } else {
        v = Math.max(decayLevel(v, dt), baseLevel(i, COUNT, t, strength));
      }
      this.levels[i] = v;
      this.paint(i, v);
    }
    // parallax easing
    this.cx += (this.px - this.cx) * Math.min(1, dt / 120);
    this.cy += (this.py - this.cy) * Math.min(1, dt / 120);
    const photo = this.host.querySelector<HTMLElement>('.photo');
    if (photo) photo.style.transform = `translate(${this.cx.toFixed(2)}px, ${this.cy.toFixed(2)}px)`;
    this.raf = requestAnimationFrame((n) => this.frame(n));
  }

  private paint(i: number, v: number): void {
    const s = `scaleY(${Math.min(1, Math.max(0.06, v)).toFixed(3)})`;
    for (const el of this.els[i]) el.style.transform = s;
  }

  private renderStatic(): void {
    const st = this.status();
    const p = this.progress() / 100;
    const strength = this.strength();
    for (let i = 0; i < COUNT; i++) {
      const v = st === 'success' ? 1 : st === 'error' ? 0.06 : strength !== null ? baseLevel(i, COUNT, 0, strength) : 0.15 + (i / COUNT < p ? 0.45 : 0);
      this.levels[i] = v;
      this.paint(i, v);
    }
  }

  private teardown(): void {
    this.stop();
    this.cleanup.forEach((f) => f());
    this.cleanup = [];
    this.ready = false;
  }
}
