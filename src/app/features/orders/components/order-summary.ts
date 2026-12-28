import { t } from '../../../core/i18n/i18n';
import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PricePipe } from '../../../shared/pipes/price.pipe';
import { environment } from '../../../../environments/environment';
import { whatsappUrl } from '../data-access/whatsapp';
import { ORDER_STATUS_META, Order } from '../models/order.models';
import { OrderTracker } from './order-tracker';

/** Order card used in the list and the detail page. */
@Component({
  selector: 'app-order-summary',
  imports: [DatePipe, PricePipe, RouterLink, OrderTracker],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="rounded-2xl border border-zinc-700 bg-zinc-900 p-5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="font-semibold">
          @if (link()) { <a [routerLink]="['/orders', order().id]" class="hover:underline">{{ t('Pedido', 'Order') }} #{{ order().id }}</a> }
          @else { {{ t('Pedido', 'Order') }} #{{ order().id }} }
        </h2>
        <span class="rounded-full px-3 py-1 text-xs font-medium" [class]="meta().cls">{{ meta().label }}</span>
      </div>
      <p class="text-sm text-zinc-400"><time [attr.datetime]="order().createdAt">{{ order().createdAt | date: 'medium' }}</time></p>
      <app-order-tracker [status]="order().status" />
      <ul class="mt-3 divide-y divide-zinc-800 text-sm">
        @for (i of order().items; track i.productId) {
          <li class="flex justify-between gap-4 py-1.5"><span>{{ i.quantity }} × {{ i.name }}</span><span>{{ i.finalUnitPrice * i.quantity | price }}</span></li>
        }
      </ul>
      <dl class="mt-3 space-y-1 text-sm">
        <div class="flex justify-between"><dt>Subtotal</dt><dd>{{ order().subtotal | price }}</dd></div>
        @if (order().discountTotal > 0) {
          <div class="flex justify-between text-emerald-300"><dt>{{ t('Descuento', 'Discount') }}{{ order().couponCode ? ' (' + order().couponCode + ')' : '' }}</dt><dd>-{{ order().discountTotal | price }}</dd></div>
        }
        <div class="flex justify-between text-base font-bold"><dt>Total</dt><dd>{{ order().total | price }}</dd></div>
      </dl>
      @if (order().status === 'PENDING') {
        <div class="mt-4 flex flex-wrap items-center gap-3">
          @if (payUrl(); as url) {
            <a [href]="url" target="_blank" rel="noopener noreferrer" class="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#25D366] px-5 py-2 text-sm font-semibold text-black hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
              <svg aria-hidden="true" viewBox="0 0 24 24" class="size-5" fill="currentColor"><path d="M20.5 3.5A11.8 11.8 0 0 0 12 0 12 12 0 0 0 1.6 17.9L0 24l6.3-1.6A12 12 0 0 0 12 24a12 12 0 0 0 8.5-20.5ZM12 22a9.9 9.9 0 0 1-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4A10 10 0 1 1 12 22Zm5.5-7.4c-.3-.2-1.8-.9-2-1s-.5-.2-.7.1-.8 1-1 1.2-.4.2-.7 0a8.2 8.2 0 0 1-4.1-3.6c-.3-.5.3-.5.9-1.6a.6.6 0 0 0 0-.6l-.9-2.2c-.2-.5-.5-.5-.7-.5h-.6a1.2 1.2 0 0 0-.9.4 3.7 3.7 0 0 0-1.1 2.7 6.4 6.4 0 0 0 1.4 3.4 14.6 14.6 0 0 0 5.6 4.9c2 .8 2.8.9 3.8.7a3.2 3.2 0 0 0 2.1-1.5 2.6 2.6 0 0 0 .2-1.5c-.1-.1-.3-.2-.6-.4Z"/></svg>
              {{ t('Pagar por WhatsApp', 'Pay via WhatsApp') }}
            </a>
          } @else {
            <p class="text-sm text-zinc-300">{{ t('Pendiente de pago: coordina el pago con la tienda.', 'Awaiting payment: arrange it with the store.') }}</p>
          }
          <button type="button" [disabled]="busy()" (click)="cancel.emit(order())" class="rounded-lg border border-red-900 px-3 py-1.5 text-sm font-medium text-red-300 hover:bg-red-950 disabled:opacity-50">{{ t('Cancelar pedido', 'Cancel order') }}</button>
        </div>
      }
    </article>
  `,
})
export class OrderSummary {
  protected readonly t = t;
  readonly order = input.required<Order>();
  readonly link = input(true);
  readonly busy = input(false);
  readonly cancel = output<Order>();
  protected payUrl(): string {
    return whatsappUrl(this.order(), environment.whatsappNumber);
  }
  protected meta() {
    return ORDER_STATUS_META[this.order().status] ?? { label: this.order().status, cls: 'bg-zinc-800 text-zinc-300' };
  }
}
