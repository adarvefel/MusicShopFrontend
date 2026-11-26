import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { CartService } from '../../features/cart/data-access/cart.service';

@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="sticky top-0 z-20 border-b border-zinc-200 bg-white/90 backdrop-blur">
      <div class="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <a routerLink="/" class="flex items-center gap-2 rounded text-lg font-bold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600">
          <span aria-hidden="true" class="grid size-8 place-items-center rounded-lg bg-amber-500 text-white">♪</span>
          MusicShop
        </a>
        <nav aria-label="Principal" class="flex items-center gap-1 text-sm font-medium sm:gap-2">
          <a routerLink="/" routerLinkActive="bg-zinc-100" [routerLinkActiveOptions]="{ exact: true }" class="rounded-md px-3 py-2 hover:bg-zinc-100">Catálogo</a>
          @if (auth.isAuthenticated()) {
            <a routerLink="/orders" routerLinkActive="bg-zinc-100" class="rounded-md px-3 py-2 hover:bg-zinc-100">Pedidos</a>
          }
          @if (auth.isAdmin()) {
            <a routerLink="/admin" routerLinkActive="bg-zinc-100" class="rounded-md px-3 py-2 hover:bg-zinc-100">Admin</a>
          }
          <a routerLink="/cart" routerLinkActive="bg-zinc-100" class="relative rounded-md px-3 py-2 hover:bg-zinc-100" [attr.aria-label]="cartLabel()">
            Carrito
            @if (cart.count() > 0) {
              <span aria-hidden="true" class="ml-1 inline-flex min-w-5 justify-center rounded-full bg-amber-500 px-1.5 text-xs font-semibold text-white">{{ cart.count() }}</span>
            }
          </a>
          @if (auth.user(); as user) {
            <span class="hidden max-w-32 truncate text-zinc-500 md:inline" [title]="user.email">{{ user.name }}</span>
            <button type="button" (click)="auth.logout()" class="rounded-md px-3 py-2 text-zinc-700 hover:bg-zinc-100">Salir</button>
          } @else {
            <a routerLink="/login" class="rounded-md bg-zinc-900 px-3 py-2 text-white hover:bg-zinc-700">Entrar</a>
          }
        </nav>
      </div>
    </header>
  `,
})
export class Header {
  protected readonly auth = inject(AuthService);
  protected readonly cart = inject(CartService);
  protected readonly cartLabel = computed(() => `Carrito, ${this.cart.count()} artículos`);
}
