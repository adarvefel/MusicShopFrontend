import { t } from '../../../core/i18n/i18n';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { errorMessage } from '../../../core/api/api-client';
import { PricePipe } from '../../../shared/pipes/price.pipe';
import { Spinner } from '../../../shared/ui/spinner';
import { StateMessage } from '../../../shared/ui/state-message';
import { OrdersService } from '../../orders/data-access/orders.service';
import { cleanPhone, whatsappUrl } from '../../orders/data-access/whatsapp';
import { CartService } from '../data-access/cart.service';

@Component({
  selector: 'app-checkout-page',
  imports: [RouterLink, PricePipe, Spinner, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="mb-6 text-2xl font-bold tracking-tight">{{ t('Finalizar compra', 'Checkout') }}</h1>
    @if (cart.loading() && !cart.cart()) {
      <app-spinner [label]="t('Cargando carrito…', 'Loading cart…')" />
    } @else if (cart.isEmpty() || !cart.cart()) {
      <app-state-message [title]="t('No hay nada que comprar', 'Nothing to buy')" [message]="t('Tu carrito está vacío.', 'Your cart is empty.')">
        <a routerLink="/catalog" class="mt-5 inline-block rounded-lg bg-accent px-4 py-2 text-sm font-medium text-black">{{ t('Ver catálogo', 'View catalog') }}</a>
      </app-state-message>
    } @else if (cart.cart(); as c) {
      <section class="max-w-2xl rounded-2xl border border-zinc-700 bg-zinc-900 p-5">
        <h2 class="font-semibold">{{ t('Revisa tu pedido', 'Review your order') }}</h2>
        <ul class="mt-3 divide-y divide-zinc-800 text-sm">
          @for (i of c.items; track i.productId) {
            <li class="flex justify-between gap-4 py-2"><span>{{ i.quantity }} × {{ i.name }}</span><span>{{ i.finalUnitPrice * i.quantity | price }}</span></li>
          }
        </ul>
        <dl class="mt-4 space-y-1 text-sm">
          <div class="flex justify-between"><dt>Subtotal</dt><dd>{{ c.subtotal | price }}</dd></div>
          @if (c.discountTotal > 0) {
            <div class="flex justify-between text-emerald-300"><dt>{{ t('Descuento', 'Discount') }}{{ c.couponCode ? ' (' + c.couponCode + ')' : '' }}</dt><dd>-{{ c.discountTotal | price }}</dd></div>
          }
          <div class="flex justify-between text-lg font-bold"><dt>Total</dt><dd>{{ c.total | price }}</dd></div>
        </dl>

        @if (whatsappOn) {
          <p class="mt-4 rounded-lg border border-zinc-700 bg-black/30 px-3 py-2 text-sm text-zinc-300">
            {{ t('El pago se coordina por', 'Payment is arranged via') }} <strong class="text-zinc-100">WhatsApp</strong>{{ t(': al confirmar se abre un chat con la tienda con tu pedido listo para enviar.', ': when you confirm, a chat with the store opens with your order ready to send.') }}
          </p>
        }
        <label for="addr" class="mt-5 mb-1 block text-sm font-medium">{{ t('Dirección de envío (opcional)', 'Shipping address (optional)') }}</label>
        <textarea id="addr" rows="3" [value]="address()" (input)="onAddress($event)" class="w-full rounded-lg border border-zinc-700 px-3 py-2"></textarea>

        @if (error()) {
          <p role="alert" class="mt-4 rounded-lg bg-red-950 px-4 py-2 text-sm text-red-200">{{ error() }}</p>
        }
        <button type="button" (click)="confirm()" [disabled]="submitting()" class="mt-5 w-full rounded-lg bg-accent px-4 py-2.5 font-medium text-black hover:bg-accent-hover disabled:opacity-60">
          {{ submitting() ? t('Procesando…', 'Processing…') : whatsappOn ? t('Confirmar y pagar por WhatsApp', 'Confirm and pay via WhatsApp') : t('Confirmar pedido', 'Confirm order') }}
        </button>
      </section>
    }
  `,
})
export class CheckoutPage {
  protected readonly t = t;
  protected readonly cart = inject(CartService);
  private readonly orders = inject(OrdersService);
  private readonly router = inject(Router);

  protected readonly address = signal('');
  protected readonly whatsappOn = !!cleanPhone(environment.whatsappNumber);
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
    // La pestaña se abre dentro del clic (así el navegador no la bloquea) y se redirige cuando el pedido existe.
    const wa = this.whatsappOn ? window.open('', '_blank') : null;
    this.orders.create(shippingAddress).subscribe({
      next: (order) => {
        const url = whatsappUrl(order, environment.whatsappNumber);
        if (wa && url) {
          wa.opener = null;
          wa.location.href = url;
        } else {
          wa?.close();
        }
        this.cart.refresh(); // server emptied the cart
        void this.router.navigate(['/orders', order.id], { queryParams: { created: 1 } });
      },
      error: (e: unknown) => {
        wa?.close();
        this.error.set(errorMessage(e, t('No se pudo crear el pedido.', 'Couldn’t create the order.')));
        this.cart.refresh();
        this.submitting.set(false);
      },
    });
  }
}
