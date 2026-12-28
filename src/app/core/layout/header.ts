import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { lang, setLang, t } from '../i18n/i18n';
import { AuthService } from '../auth/auth.service';
import { CartService } from '../../features/cart/data-access/cart.service';

@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .bar { position: absolute; left: 0; width: 100%; height: 2px; border-radius: 2px; background: currentColor; transition: transform 250ms cubic-bezier(0.23, 1, 0.32, 1), opacity 150ms ease; }
    .b1 { top: 0; }
    .b2 { top: 7px; }
    .b3 { top: 14px; }
    .is-open .b1 { transform: translateY(7px) rotate(45deg); }
    .is-open .b2 { opacity: 0; }
    .is-open .b3 { transform: translateY(-7px) rotate(-45deg); }
    @media (max-width: 767px) {
      .menu.flex { animation: menu-in 220ms cubic-bezier(0.23, 1, 0.32, 1); }
      .menu a, .menu button { min-height: 3rem; padding-inline: 0.75rem; }
    }
    @keyframes menu-in { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: none; } }
    @media (prefers-reduced-motion: reduce) { .bar { transition: none; } .menu.flex { animation: none; } }
  `,
  template: `
    <header class="sticky top-0 z-20 border-b pt-[env(safe-area-inset-top)] border-zinc-700 bg-zinc-950/90 backdrop-blur" (keydown.escape)="open.set(false)">
      <div class="page-container flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 sm:py-3">
        <a routerLink="/" class="flex items-center gap-2 min-h-11 rounded font-display text-xl sm:text-2xl tracking-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover">
          <img src="brand/riffo-logo.svg" alt="Riffo Music" width="522" height="100" class="h-8 w-auto sm:h-9" />
          <span class="sr-only">, {{ t('inicio', 'home') }}</span>
        </a>
        <div class="flex items-center gap-1 md:hidden">
          <a routerLink="/cart" (click)="open.set(false)" class="relative inline-flex size-11 items-center justify-center rounded-md hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-accent-hover">
            <svg aria-hidden="true" viewBox="0 0 24 24" class="size-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a1 1 0 0 0 1 .8h8.8a1 1 0 0 0 1-.8L20 7H6"/></svg>
            <span class="sr-only">{{ t('Carrito', 'Cart') }}, {{ cart.count() }} {{ cart.count() === 1 ? t('artículo', 'item') : t('artículos', 'items') }}</span>
            @if (cart.count() > 0) {
              <span aria-hidden="true" class="absolute right-0.5 top-0.5 inline-flex min-w-4 justify-center rounded-full bg-accent px-1 text-[0.65rem] font-bold leading-4 text-black">{{ cart.count() }}</span>
            }
          </a>
          <button
            type="button"
            class="burger inline-flex size-11 items-center justify-center rounded-md hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-accent-hover"
            [class.is-open]="open()"
            [attr.aria-expanded]="open()"
            aria-controls="main-menu"
            [attr.aria-label]="open() ? t('Cerrar menú', 'Close menu') : t('Abrir menú', 'Open menu')"
            (click)="open.set(!open())"
          >
            <span class="relative block h-4 w-6" aria-hidden="true"><span class="bar b1"></span><span class="bar b2"></span><span class="bar b3"></span></span>
          </button>
        </div>
        <nav
          id="main-menu"
          [attr.aria-label]="t('Principal', 'Main')"
          (click)="open.set(false)"
          class="menu w-full flex-col items-stretch gap-1 pb-2 pt-1 text-base font-medium md:flex md:w-auto md:flex-1 md:flex-row md:items-center md:gap-3 md:pb-0 md:pt-0 md:text-sm"
          [class.flex]="open()"
          [class.hidden]="!open()"
        >
          <div class="contents md:flex md:flex-1 md:flex-wrap md:items-center md:justify-center md:gap-1 lg:gap-3">
            <a routerLink="/" routerLinkActive="bg-zinc-800 text-accent" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page" class="inline-flex min-h-11 items-center rounded-md px-3 py-2 hover:bg-zinc-800">{{ t('Inicio', 'Home') }}</a>
            <a routerLink="/catalog" routerLinkActive="bg-zinc-800 text-accent" ariaCurrentWhenActive="page" class="inline-flex min-h-11 items-center rounded-md px-3 py-2 hover:bg-zinc-800">{{ t('Catálogo', 'Catalog') }}</a>
            <a routerLink="/spotify" routerLinkActive="bg-zinc-800 text-accent" ariaCurrentWhenActive="page" class="inline-flex min-h-11 items-center rounded-md px-3 py-2 hover:bg-zinc-800">{{ t('Tu música', 'Your music') }}</a>
            @if (auth.isAuthenticated() && !auth.isAdmin()) {
              <a routerLink="/orders" routerLinkActive="bg-zinc-800 text-accent" ariaCurrentWhenActive="page" class="inline-flex min-h-11 items-center rounded-md px-3 py-2 hover:bg-zinc-800">{{ t('Pedidos', 'Orders') }}</a>
            }
            @if (auth.isAdmin()) {
              <a routerLink="/admin" routerLinkActive="bg-zinc-800 text-accent" ariaCurrentWhenActive="page" class="inline-flex min-h-11 items-center rounded-md px-3 py-2 hover:bg-zinc-800">Admin</a>
            }
            <a routerLink="/cart" routerLinkActive="bg-zinc-800 text-accent" ariaCurrentWhenActive="page" class="relative hidden min-h-11 items-center rounded-md px-3 py-2 hover:bg-zinc-800 md:inline-flex">
              {{ t('Carrito', 'Cart') }}<span class="sr-only">, {{ cart.count() }} {{ cart.count() === 1 ? t('artículo', 'item') : t('artículos', 'items') }}</span>
              @if (cart.count() > 0) {
                <span aria-hidden="true" class="ml-1 inline-flex min-w-5 justify-center rounded-full bg-accent px-1.5 text-xs font-semibold text-black">{{ cart.count() }}</span>
              }
            </a>
          </div>
          <div class="contents md:flex md:shrink-0 md:items-center md:gap-2">
            <button type="button" (click)="setLang(lang() === 'es' ? 'en' : 'es')" class="inline-flex min-h-11 items-center rounded-md border border-zinc-700 px-3 text-zinc-200 hover:border-accent" [attr.lang]="lang() === 'es' ? 'en' : 'es'">
              {{ lang() === 'es' ? 'English' : 'Español' }}
            </button>
            @if (auth.user(); as user) {
              <span class="hidden size-8 shrink-0 place-items-center rounded-full bg-zinc-800 text-xs font-bold uppercase text-zinc-200 md:grid" [title]="user.name + ' · ' + user.email" role="img" [attr.aria-label]="t('Sesión de ', 'Signed in as ') + user.name">{{ user.name.charAt(0) }}</span>
              <button type="button" (click)="auth.logout()" class="inline-flex min-h-11 items-center rounded-md px-3 py-2 text-zinc-300 hover:bg-zinc-800">{{ t('Salir', 'Log out') }}</button>
            } @else {
              <a routerLink="/login" class="rounded-md bg-accent px-3 py-2 text-black hover:bg-accent-hover">{{ t('Entrar', 'Log in') }}</a>
            }
          </div>
        </nav>
      </div>
    </header>
  `,
})
export class Header {
  protected readonly t = t;
  protected readonly lang = lang;
  protected readonly setLang = setLang;
  protected readonly auth = inject(AuthService);
  protected readonly cart = inject(CartService);
  protected readonly open = signal(false);
}
