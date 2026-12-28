import { t } from '../../../core/i18n/i18n';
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
    <h1 class="mb-6 text-2xl font-bold tracking-tight">{{ t('Tu carrito', 'Your cart') }}</h1>
    @if (!auth.isAuthenticated()) {
      <app-state-message [title]="t('Inicia sesión para ver tu carrito', 'Log in to see your cart')" [message]="t('Tu carrito se guarda en tu cuenta.', 'Your cart is saved to your account.')">
        <a routerLink="/login" [queryParams]="{ returnUrl: '/cart' }" class="mt-5 inline-block rounded-lg bg-accent px-4 py-2 text-sm font-medium text-black hover:bg-accent-hover">{{ t('Entrar', 'Log in') }}</a>
      </app-state-message>
    } @else if (cart.loading() && !cart.cart()) {
      <app-spinner [label]="t('Cargando carrito…', 'Loading cart…')" />
    } @else if (cart.isEmpty()) {
      <app-state-message [title]="t('Tu carrito está vacío', 'Your cart is empty')" [message]="t('Añade algo de música a tu vida.', 'Add some music to your life.')">
        <a routerLink="/catalog" class="mt-5 inline-block rounded-lg bg-accent px-4 py-2 text-sm font-medium text-black hover:bg-accent-hover">{{ t('Ver catálogo', 'View catalog') }}</a>
      </app-state-message>
    } @else if (cart.cart(); as c) {
      @if (error()) {
        <p role="alert" class="mb-4 rounded-lg bg-red-950 px-4 py-2 text-sm text-red-200">{{ error() }}</p>
      }
      <div class="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]" [attr.aria-busy]="busy()">
        <ul class="divide-y divide-zinc-800 rounded-2xl border border-zinc-700 bg-zinc-900">
          @for (i of c.items; track i.productId) {
            <li class="flex gap-4 p-4">
              <img [src]="i.imageUrl | img" alt="" class="size-20 shrink-0 rounded-lg bg-zinc-800 object-cover" />
              <div class="flex min-w-0 flex-1 flex-col gap-2">
                <a [routerLink]="['/products', i.productId]" class="truncate font-medium hover:underline">{{ i.name }}</a>
                <app-price-tag [price]="i.unitPrice" [finalPrice]="i.finalUnitPrice" [discountPercent]="discount(i.unitPrice, i.finalUnitPrice)" />
                <div class="mt-auto flex items-center gap-3">
                  <div class="flex items-center rounded-lg border border-zinc-700" role="group" [attr.aria-label]="t('Cantidad de ', 'Quantity of ') + i.name">
                    <button type="button" [disabled]="busy()" (click)="run(cart.setQuantity(i.productId, i.quantity - 1))" class="px-3 py-1.5 hover:bg-zinc-800 disabled:opacity-40" [attr.aria-label]="t('Reducir cantidad de ', 'Decrease quantity of ') + i.name">−</button>
                    <span class="min-w-8 text-center text-sm" aria-live="polite">{{ i.quantity }}</span>
                    <button type="button" [disabled]="busy()" (click)="run(cart.setQuantity(i.productId, i.quantity + 1))" class="px-3 py-1.5 hover:bg-zinc-800 disabled:opacity-40" [attr.aria-label]="t('Aumentar cantidad de ', 'Increase quantity of ') + i.name">+</button>
                  </div>
                  <button type="button" [disabled]="busy()" (click)="run(cart.remove(i.productId))" class="text-sm text-red-300 hover:underline" [attr.aria-label]="t('Quitar ', 'Remove ') + i.name">{{ t('Quitar', 'Remove') }}</button>
                </div>
              </div>
              <p class="font-semibold">{{ i.finalUnitPrice * i.quantity | price }}</p>
            </li>
          }
        </ul>

        <aside class="h-fit rounded-2xl border border-zinc-700 bg-zinc-900 p-5" [attr.aria-label]="t('Resumen', 'Summary')">
          <h2 class="font-semibold">{{ t('Resumen', 'Summary') }}</h2>

          <form (submit)="$event.preventDefault(); applyCoupon()" class="mt-4">
            @if (c.couponCode) {
              <span class="mb-1 block text-sm font-medium">{{ t('Cupón', 'Coupon') }}</span>
              <p class="flex items-center justify-between rounded-lg bg-emerald-950 px-3 py-2 text-sm text-emerald-300">
                <span>{{ t('Aplicado:', 'Applied:') }} <strong>{{ c.couponCode }}</strong></span>
                <button type="button" [disabled]="busy()" (click)="run(cart.removeCoupon())" class="underline">{{ t('Quitar', 'Remove') }}</button>
              </p>
            } @else {
              <label for="coupon" class="mb-1 block text-sm font-medium">{{ t('Cupón', 'Coupon') }}</label>
              <div class="flex gap-2">
                <input id="coupon" type="text" [value]="code()" (input)="onCode($event)" autocomplete="off" class="min-w-0 flex-1 rounded-lg border border-zinc-700 px-3 py-2 uppercase" [attr.aria-describedby]="couponError() ? 'coupon-msg' : null" />
                <button type="submit" [disabled]="busy() || !code().trim()" class="rounded-lg border border-zinc-700 px-3 py-2 text-sm font-medium hover:bg-zinc-800 disabled:opacity-40">{{ t('Aplicar', 'Apply') }}</button>
              </div>
            }
            @if (couponError()) { <p id="coupon-msg" role="alert" class="mt-1 text-sm text-red-300">{{ couponError() }}</p> }
          </form>

          <dl class="mt-5 space-y-2 text-sm">
            <div class="flex justify-between"><dt>Subtotal</dt><dd>{{ c.subtotal | price }}</dd></div>
            @if (c.discountTotal > 0) {
              <div class="flex justify-between text-emerald-300"><dt>{{ t('Descuento', 'Discount') }}</dt><dd>-{{ c.discountTotal | price }}</dd></div>
            }
            <div class="flex justify-between border-t border-zinc-700 pt-2 text-lg font-bold"><dt>Total</dt><dd>{{ c.total | price }}</dd></div>
          </dl>
          <a routerLink="/cart/checkout" class="mt-5 block rounded-lg bg-accent px-4 py-2.5 text-center font-medium text-black hover:bg-accent-hover">{{ t('Finalizar compra', 'Checkout') }}</a>
          <button type="button" [disabled]="busy()" (click)="run(cart.clear())" class="mt-3 w-full text-sm text-zinc-300 hover:underline">{{ t('Vaciar carrito', 'Empty cart') }}</button>
        </aside>
      </div>
    }
  `,
})
export class CartPage {
  protected readonly t = t;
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
        this.error.set(errorMessage(e, t('No se pudo actualizar el carrito.', 'Couldn’t update the cart.')));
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
        this.couponError.set(errorMessage(e, t('Cupón no válido.', 'Invalid coupon.')));
        this.busy.set(false);
      },
    });
  }
}
