import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { lang, t } from './core/i18n/i18n';
import { Header } from './core/layout/header';
import { MiniPlayer, MiniPlayerState } from './core/layout/mini-player';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Header, MiniPlayer],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a href="#main" class="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-accent focus:text-black focus:p-2">{{ t('Saltar al contenido', 'Skip to content') }}</a>
    <app-header />
    <main id="main" [style.padding-bottom]="mini.visible() ? '1rem' : null" class="page-container min-w-0 py-[clamp(1.25rem,0.75rem+2vw,3rem)]"><router-outlet /></main>
    <footer [style.padding-bottom]="mini.visible() ? 'calc(5.5rem + env(safe-area-inset-bottom))' : null" class="border-t border-zinc-700 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-sm text-zinc-400"><div class="page-container text-center">© Riffo Music</div></footer>
    <app-mini-player />
  `,
})
export class App {
  protected readonly t = t;

  constructor() {
    document.documentElement.lang = lang();
  }

  protected readonly mini = inject(MiniPlayerState);
}
