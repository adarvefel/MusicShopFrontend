import { t } from '../../../core/i18n/i18n';
import { ChangeDetectionStrategy, Component, effect, input, signal, untracked } from '@angular/core';
import { AuthStatus } from './auth-visual.logic';

/**
 * Escena única de portada de álbum (una sola transición continua entre login y registro).
 * - login: el formulario vive sobre la portada (Cara A) y el vinilo está dentro de la funda.
 * - register: el vinilo sale de la funda y los campos aparecen sobre su etiqueta (Cara B).
 * Cambiar de modo NO recarga nada: la funda se queda y el disco entra o sale animado.
 */
@Component({
  selector: 'app-auth-album',
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; --d: clamp(32rem, 40vw, 38rem); --ease: cubic-bezier(0.23, 1, 0.32, 1); --t: 1100ms; }

    .scene { margin-inline: auto; width: 100%; max-width: 84rem; }

    /* ---------- funda ---------- */
    .sleeve {
      position: relative; z-index: 10; overflow: hidden; border-radius: 0.75rem; background: #18181b; margin-inline: auto; width: 100%; max-width: 32rem;
      box-shadow: 0 30px 60px -20px rgba(0, 0, 0, 0.8), inset 0 0 0 1px rgba(255, 255, 255, 0.06);
      animation: rise 700ms var(--ease) both;
      transition: height var(--t) var(--ease);
    }
    .sleeve::after { content: ''; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(115deg, rgba(255,255,255,.1), transparent 30%, transparent 70%, rgba(255,255,255,.05)); }
    .cover-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    .flash { position: absolute; inset: 0; opacity: 0; pointer-events: none; background: radial-gradient(circle at 50% 60%, rgba(29,185,84,.85), rgba(29,185,84,0) 65%); }
    .ok .flash { animation: flash 900ms cubic-bezier(0.77, 0, 0.175, 1) both; }
    .copy { transition: opacity 500ms var(--ease) 300ms, transform 500ms var(--ease) 300ms; }
    .scene:not(.register) .copy { opacity: 0; transform: translateY(10px); transition-delay: 0ms; pointer-events: none; }
    .panel-in { animation: label-in 600ms var(--ease) both; }

    /* ---------- vinilo ---------- */
    .disc-wrap { position: relative; z-index: 0; }
    .disc-inner { display: grid; place-items: center; }
    .disc {
      position: absolute; left: 50%; top: 50%; aspect-ratio: 1; border-radius: 9999px; translate: -50% -50%;
      background: repeating-radial-gradient(circle at center, #0a0a0a 0 2px, #181818 2px 4px);
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.7);
      animation: spin 9s linear infinite;
    }
    .ok .disc { animation-duration: 1.1s; }
    .sheen { position: absolute; inset: 0; border-radius: 9999px; background: conic-gradient(from 20deg, transparent 0 10%, rgba(255,255,255,.14) 16%, transparent 24% 60%, rgba(255,255,255,.1) 66%, transparent 74%); }
    .ring { position: absolute; inset: 31%; border-radius: 9999px; border: 2px solid rgba(29, 185, 84, 0.35); }
    .label-card {
      position: relative; width: calc(100% - 2rem); max-width: 24rem; border-radius: 1.25rem;
      background: rgba(9, 9, 11, 0.94); border: 1px solid rgba(29, 185, 84, 0.45);
      box-shadow: 0 12px 40px rgba(0, 0, 0, 0.6), 0 0 0 6px rgba(9, 9, 11, 0.5);
    }

    @keyframes rise { from { opacity: 0; transform: translateY(24px) scale(0.98); } to { opacity: 1; transform: none; } }
    @keyframes label-in { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
    @keyframes spin { to { transform: rotate(360deg); } }
    @keyframes flash { 0% { opacity: 0; } 35% { opacity: 1; } 100% { opacity: 0.25; } }
    @keyframes fade { from { opacity: 0; } to { opacity: 1; } }

    /* ---------- escritorio: la funda se desplaza y el disco sale por la derecha ---------- */
    @media (min-width: 1024px) {
      .scene { display: flex; align-items: center; justify-content: center; }
      .sleeve { width: var(--d); max-width: none; height: var(--d); flex: none; }
      /* overflow recortado: el disco rota y, aun invisible, su caja ampliaba el scroll de la página */
      .disc-wrap { flex: none; width: 0; height: calc(var(--d) + 12rem); margin-block: -6rem; overflow: hidden; transition: width var(--t) var(--ease); }
      .scene.register .disc-wrap { width: calc(var(--d) * 0.84); }
      .disc-inner {
        position: absolute; top: 6rem; left: calc(var(--d) * -0.16); width: var(--d); height: var(--d);
        transform: translateX(-100%) rotate(-25deg); opacity: 0;
        transition: transform var(--t) var(--ease), opacity 300ms linear var(--t);
      }
      .scene.register .disc-inner { transform: none; opacity: 1; transition: transform var(--t) var(--ease), opacity 1ms linear; }
      .disc { width: var(--d); }
    }
    /* ---------- móvil / tablet: el disco se despliega bajo la funda ---------- */
    @media (max-width: 1023px) {
      .sleeve { height: 31rem; }
      .scene.register .sleeve { height: 8.5rem; }
      .disc-wrap { margin-top: -1.5rem; max-height: 0; overflow: hidden; border-radius: 1.5rem; opacity: 0; transition: max-height var(--t) var(--ease), opacity 600ms linear; }
      .scene.register .disc-wrap { max-height: 46rem; opacity: 1; }
      .disc-inner { position: relative; padding-block: 1.25rem; }
      .disc { width: max(140%, 34rem); }
    }
    @media (prefers-reduced-motion: reduce) {
      :host { --t: 1ms; }
      .sleeve, .panel-in { animation: fade 250ms linear both; }
      .disc, .ok .disc { animation: none; }
      .disc-inner { transition: none !important; }
      .ok .flash { animation: fade 250ms linear both; opacity: 0.4; }
    }
  `,
  template: `
    <div class="scene" [class.register]="mode() === 'register'" [class.ok]="status() === 'success'" [class.err]="status() === 'error'">
      <div class="sleeve">
        <img class="cover-img" src="https://images.unsplash.com/photo-1511379938547-c1f69419868d?auto=format&fit=crop&w=1200&q=70" alt="" />
        <div class="absolute inset-0 bg-gradient-to-t from-black via-black/70 to-black/40" aria-hidden="true"></div>
        <div class="flash" aria-hidden="true"></div>

        <div class="relative flex h-full flex-col gap-6 p-5 sm:p-7">
          <div class="flex items-center justify-between text-[0.7rem] font-medium uppercase tracking-[0.25em] text-zinc-300" aria-hidden="true">
            <span>Riffo Music Records</span>
            <span class="rounded border border-white/30 px-2 py-0.5">{{ mode() === 'login' ? t('Cara A', 'Side A') : t('Cara B', 'Side B') }}</span>
          </div>

          @if (loginShown()) {
            <div class="panel-in my-auto rounded-2xl border border-white/10 bg-zinc-950/80 p-5 backdrop-blur-md sm:p-7">
              <ng-content select="[login]" />
            </div>
          }

          <div class="copy mt-auto" aria-hidden="true">
            <p class="font-display text-3xl leading-tight text-white sm:text-5xl">{{ t('Tu música,', 'Your music,') }}<br />{{ t('tu ritmo.', 'your rhythm.') }}</p>
            <p class="mt-2 hidden text-sm text-zinc-300 lg:block">{{ t('Saca tu disco y empieza tu colección.', 'Get your record and start your collection.') }}</p>
          </div>
        </div>
      </div>

      <div class="disc-wrap">
        <div class="disc-inner">
          <div class="disc" aria-hidden="true"><span class="sheen"></span><span class="ring"></span></div>
          @if (registerShown()) {
            <div class="label-card panel-in p-5 sm:p-6">
              <ng-content select="[register]" />
            </div>
          }
        </div>
      </div>
    </div>

    <p class="sr-only" aria-live="polite">{{ status() === 'success' ? t('Listo, redirigiendo', 'Done, redirecting') : status() === 'error' ? t('Ha ocurrido un error', 'Something went wrong') : '' }}</p>
  `,
})
export class AuthAlbum {
  protected readonly t = t;
  readonly mode = input<'login' | 'register'>('login');
  readonly status = input<AuthStatus>('idle');

  /** El formulario viejo se retira al instante; el nuevo aparece cuando el disco ya casi llegó. */
  protected readonly loginShown = signal(false);
  protected readonly registerShown = signal(false);
  private first = true;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    effect((onCleanup) => {
      const m = this.mode();
      untracked(() => {
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
        const delay = this.first || reduced ? 0 : m === 'register' ? 700 : 650;
        this.first = false;
        clearTimeout(this.timer);
        if (m === 'login') {
          this.registerShown.set(false);
          this.timer = setTimeout(() => this.loginShown.set(true), delay);
        } else {
          this.loginShown.set(false);
          this.timer = setTimeout(() => this.registerShown.set(true), delay);
        }
      });
      onCleanup(() => clearTimeout(this.timer));
    });
  }
}
