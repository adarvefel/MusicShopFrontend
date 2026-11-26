import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { errorMessage } from '../../../core/api/api-client';
import { AuthService } from '../../../core/auth/auth.service';
import { ImagePipe } from '../../../shared/pipes/image.pipe';
import { PricePipe } from '../../../shared/pipes/price.pipe';
import { PriceTag } from '../../../shared/ui/price-tag';
import { Spinner } from '../../../shared/ui/spinner';
import { StateMessage } from '../../../shared/ui/state-message';
import { CartService } from '../data-access/cart.service';
import { Cart } from '../models/cart.models';

@Component({
  selector: 'app-cart-page',
  imports: [RouterLink, PricePipe, PriceTag, ImagePipe, Spinner, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="mb-6 text-2xl font-bold tracking-tight">Tu carrito</h1>
    @if (!auth.isAuthenticated()) {
      <app-state-message title="Inicia sesión para ver tu carrito" message="Tu carrito se guarda en tu cuenta.">
        <a routerLink="/login" [queryParams]="{ returnUrl: '/cart' }" class="mt-5 inline-block rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700">Entrar</a>
      </app-state-message>
    } @else if (cart.loading() && !cart.cart()) {
      <app-spinner label="Cargando carrito…" />
    } @else if (cart.isEmpty()) {
      <app-state-message title="Tu carrito está vacío" message="Añade algo de música a tu vida.">
        <a routerLink="/" class="mt-5 inline-block rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700">Ver catálogo</a>
      </app-state-message>
    } @else if (cart.cart(); as c) {
      @if (error()) {
        <p role="alert" class="mb-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-800">{{ error() }}</p>
      }
      <div class="grid gap-8 lg:grid-cols-[1fr_22rem]" [attr.aria-busy]="busy()">
        <ul class="divide-y divide-zinc-200 rounded-2xl border border-zinc-200 bg-white">
          @for (i of c.items; track i.productId) {
            <li class="flex gap-4 p-4">
              <img [src]="i.imageUrl | img" alt="" class="size-20 shrink-0 rounded-lg bg-zinc-100 object-cover" />
              <div class="flex min-w-0 flex-1 flex-col gap-2">
                <a [routerLink]="['/products', i.productId]" class="truncate font-medium hover:underline">{{ i.name }}</a>
                <app-price-tag [price]="i.unitPrice" [finalPrice]="i.finalUnitPrice" [discountPercent]="discount(i.unitPrice, i.finalUnitPrice)" />
                <div class="mt-auto flex items-center gap-3">
                  <div class="flex items-center rounded-lg border border-zinc-300" role="group" [attr.aria-label]="'Cantidad de ' + i.name">
                    <button type="button" [disabled]="busy()" (click)="run(cart.setQuantity(i.productId, i.quantity - 1))" class="px-3 py-1.5 hover:bg-zinc-100 disabled:opacity-40" [attr.aria-label]="'Reducir cantidad de ' + i.name">−</button>
                    <span class="min-w-8 text-center text-sm" aria-live="polite">{{ i.quantity }}</span>
                    <button type="button" [disabled]="busy()" (click)="run(cart.setQuantity(i.productId, i.quantity + 1))" class="px-3 py-1.5 hover:bg-zinc-100 disabled:opacity-40" [attr.aria-label]="'Aumentar cantidad de ' + i.name">+</button>
                  </div>
                  <button type="button" [disabled]="busy()" (click)="run(cart.remove(i.productId))" class="text-sm text-red-700 hover:underline" [attr.aria-label]="'Quitar ' + i.name">Quitar</button>
                </div>
              </div>
              <p class="font-semibold">{{ i.finalUnitPrice * i.quantity | price }}</p>
            </li>
          }
        </ul>

        <aside class="h-fit rounded-2xl border border-zinc-200 bg-white p-5" aria-label="Resumen">
          <h2 class="font-semibold">Resumen</h2>

          <form (submit)="$event.preventDefault(); applyCoupon()" class="mt-4">
            <label for="coupon" class="mb-1 block text-sm font-medium">Cupón</label>
            @if (c.couponCode) {
              <p class="flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                <span>Aplicado: <strong>{{ c.couponCode }}</strong></span>
                <button type="button" [disabled]="busy()" (click)="run(cart.removeCoupon())" class="underline">Quitar</button>
              </p>
            } @else {
              <div class="flex gap-2">
                <input id="coupon" type="text" [value]="code()" (input)="onCode($event)" autocomplete="off" class="min-w-0 flex-1 rounded-lg border border-zinc-300 px-3 py-2 uppercase" aria-describedby="coupon-msg" />
                <button type="submit" [disabled]="busy() || !code().trim()" class="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-medium hover:bg-zinc-100 disabled:opacity-40">Aplicar</button>
              </div>
            }
            @if (couponError()) { <p id="coupon-msg" role="alert" class="mt-1 text-sm text-red-700">{{ couponError() }}</p> }
          </form>

          <dl class="mt-5 space-y-2 text-sm">
            <div class="flex justify-between"><dt>Subtotal</dt><dd>{{ c.subtotal | price }}</dd></div>
            @if (c.discountTotal > 0) {
              <div class="flex justify-between text-emerald-700"><dt>Descuento</dt><dd>-{{ c.discountTotal | price }}</dd></div>
            }
            <div class="flex justify-between border-t border-zinc-200 pt-2 text-lg font-bold"><dt>Total</dt><dd>{{ c.total | price }}</dd></div>
          </dl>
          <a routerLink="/cart/checkout" class="mt-5 block rounded-lg bg-amber-500 px-4 py-2.5 text-center font-medium text-white hover:bg-amber-600">Finalizar compra</a>
          <button type="button" [disabled]="busy()" (click)="run(cart.clear())" class="mt-3 w-full text-sm text-zinc-600 hover:underline">Vaciar carrito</button>
        </aside>
      </div>
    }
  `,
})
export class CartPage {
  protected readonly cart = inject(CartService);
  protected readonly auth = inject(AuthService);

  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly code = signal('');
  protected readonly couponError = signal('');

  protected onCode(e: Event): void {
    this.code.set((e.target as HTMLInputElement).value);
  }

  protected discount(unit: number, final: number): number {
    return unit > 0 && final < unit ? Math.round((1 - final / unit) * 100) : 0;
  }

  protected run(op: Observable<Cart>): void {
    this.busy.set(true);
    this.error.set('');
    op.subscribe({
      next: () => this.busy.set(false),
      error: (e: unknown) => {
        this.error.set(errorMessage(e, 'No se pudo actualizar el carrito.'));
        this.busy.set(false);
      },
    });
  }

  protected applyCoupon(): void {
    this.busy.set(true);
    this.couponError.set('');
    this.cart.applyCoupon(this.code()).subscribe({
      next: () => {
        this.code.set('');
        this.busy.set(false);
      },
      error: (e: unknown) => {
        this.couponError.set(errorMessage(e, 'Cupón no válido.'));
        this.busy.set(false);
      },
    });
  }
}
