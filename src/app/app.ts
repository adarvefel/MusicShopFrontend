import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Header } from './core/layout/header';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Header],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a href="#main" class="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:p-2">Saltar al contenido</a>
    <app-header />
    <main id="main" class="mx-auto max-w-6xl px-4 py-8"><router-outlet /></main>
    <footer class="border-t border-zinc-200 py-6 text-center text-sm text-zinc-500">© MusicShop</footer>
  `,
})
export class App {}
