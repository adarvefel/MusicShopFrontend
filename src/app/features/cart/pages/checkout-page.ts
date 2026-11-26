import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { errorMessage } from '../../../core/api/api-client';
import { PricePipe } from '../../../shared/pipes/price.pipe';
import { Spinner } from '../../../shared/ui/spinner';
import { StateMessage } from '../../../shared/ui/state-message';
import { OrdersService } from '../../orders/data-access/orders.service';
import { CartService } from '../data-access/cart.service';

@Component({
  selector: 'app-checkout-page',
  imports: [RouterLink, PricePipe, Spinner, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="mb-6 text-2xl font-bold tracking-tight">Finalizar compra</h1>
    @if (cart.loading() && !cart.cart()) {
      <app-spinner label="Cargando carrito…" />
    } @else if (cart.isEmpty() || !cart.cart()) {
      <app-state-message title="No hay nada que comprar" message="Tu carrito está vacío.">
        <a routerLink="/" class="mt-5 inline-block rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white">Ver catálogo</a>
      </app-state-message>
    } @else if (cart.cart(); as c) {
      <section class="max-w-2xl rounded-2xl border border-zinc-200 bg-white p-5">
        <h2 class="font-semibold">Revisa tu pedido</h2>
        <ul class="mt-3 divide-y divide-zinc-100 text-sm">
          @for (i of c.items; track i.productId) {
            <li class="flex justify-between gap-4 py-2"><span>{{ i.quantity }} × {{ i.name }}</span><span>{{ i.finalUnitPrice * i.quantity | price }}</span></li>
          }
        </ul>
        <dl class="mt-4 space-y-1 text-sm">
          <div class="flex justify-between"><dt>Subtotal</dt><dd>{{ c.subtotal | price }}</dd></div>
          @if (c.discountTotal > 0) {
            <div class="flex justify-between text-emerald-700"><dt>Descuento{{ c.couponCode ? ' (' + c.couponCode + ')' : '' }}</dt><dd>-{{ c.discountTotal | price }}</dd></div>
          }
          <div class="flex justify-between text-lg font-bold"><dt>Total</dt><dd>{{ c.total | price }}</dd></div>
        </dl>

        <label for="addr" class="mt-5 mb-1 block text-sm font-medium">Dirección de envío (opcional)</label>
        <textarea id="addr" rows="3" [value]="address()" (input)="onAddress($event)" class="w-full rounded-lg border border-zinc-300 px-3 py-2"></textarea>

        @if (error()) {
          <p role="alert" class="mt-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-800">{{ error() }}</p>
        }
        <button type="button" (click)="confirm()" [disabled]="submitting()" class="mt-5 w-full rounded-lg bg-amber-500 px-4 py-2.5 font-medium text-white hover:bg-amber-600 disabled:opacity-60">
          {{ submitting() ? 'Procesando…' : 'Confirmar pedido' }}
        </button>
      </section>
    }
  `,
})
export class CheckoutPage {
  protected readonly cart = inject(CartService);
  private readonly orders = inject(OrdersService);
  private readonly router = inject(Router);

  protected readonly address = signal('');
  protected readonly submitting = signal(false);
  protected readonly error = signal('');

  protected onAddress(e: Event): void {
    this.address.set((e.target as HTMLTextAreaElement).value);
  }

  protected confirm(): void {
    if (this.submitting()) return;
    this.submitting.set(true);
    this.error.set('');
    const shippingAddress = this.address().trim() || undefined;
    this.orders.create(shippingAddress).subscribe({
      next: (order) => {
        this.cart.refresh(); // server emptied the cart
        void this.router.navigate(['/orders', order.id], { queryParams: { created: 1 } });
      },
      error: (e: unknown) => {
        this.error.set(errorMessage(e, 'No se pudo crear el pedido.'));
        this.submitting.set(false);
      },
    });
  }
}
