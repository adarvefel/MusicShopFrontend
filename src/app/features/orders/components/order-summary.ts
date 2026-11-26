import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PricePipe } from '../../../shared/pipes/price.pipe';
import { ORDER_STATUS_META, Order } from '../models/order.models';

/** Order card used in the list and the detail page. */
@Component({
  selector: 'app-order-summary',
  imports: [DatePipe, PricePipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="rounded-2xl border border-zinc-200 bg-white p-5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="font-semibold">
          @if (link()) { <a [routerLink]="['/orders', order().id]" class="hover:underline">Pedido #{{ order().id }}</a> }
          @else { Pedido #{{ order().id }} }
        </h2>
        <span class="rounded-full px-3 py-1 text-xs font-medium" [class]="meta().cls">{{ meta().label }}</span>
      </div>
      <p class="text-sm text-zinc-500"><time [attr.datetime]="order().createdAt">{{ order().createdAt | date: 'medium' }}</time></p>
      <ul class="mt-3 divide-y divide-zinc-100 text-sm">
        @for (i of order().items; track i.productId) {
          <li class="flex justify-between gap-4 py-1.5"><span>{{ i.quantity }} × {{ i.name }}</span><span>{{ i.finalUnitPrice * i.quantity | price }}</span></li>
        }
      </ul>
      <dl class="mt-3 space-y-1 text-sm">
        <div class="flex justify-between"><dt>Subtotal</dt><dd>{{ order().subtotal | price }}</dd></div>
        @if (order().discountTotal > 0) {
          <div class="flex justify-between text-emerald-700"><dt>Descuento{{ order().couponCode ? ' (' + order().couponCode + ')' : '' }}</dt><dd>-{{ order().discountTotal | price }}</dd></div>
        }
        <div class="flex justify-between text-base font-bold"><dt>Total</dt><dd>{{ order().total | price }}</dd></div>
      </dl>
      @if (order().status === 'PENDING') {
        <button type="button" [disabled]="busy()" (click)="cancel.emit(order())" class="mt-4 rounded-lg border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50">Cancelar pedido</button>
      }
    </article>
  `,
})
export class OrderSummary {
  readonly order = input.required<Order>();
  readonly link = input(true);
  readonly busy = input(false);
  readonly cancel = output<Order>();
  protected meta() {
    return ORDER_STATUS_META[this.order().status] ?? { label: this.order().status, cls: 'bg-zinc-100 text-zinc-700' };
  }
}
