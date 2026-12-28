import { t } from '../../../core/i18n/i18n';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { errorMessage } from '../../../core/api/api-client';
import { Spinner } from '../../../shared/ui/spinner';
import { StateMessage } from '../../../shared/ui/state-message';
import { OrderSummary } from '../components/order-summary';
import { OrdersService } from '../data-access/orders.service';
import { Order } from '../models/order.models';

@Component({
  selector: 'app-order-detail-page',
  imports: [OrderSummary, RouterLink, Spinner, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/orders" class="mb-4 inline-block text-sm text-zinc-300 hover:underline">{{ t('← Mis pedidos', '← My orders') }}</a>
    @if (created()) {
      <p role="status" class="mb-4 rounded-lg bg-emerald-950 px-4 py-2 text-sm text-emerald-300">{{ t('¡Pedido realizado! Está en estado «Pendiente de pago»: envía tu pedido por WhatsApp para pagarlo y la tienda lo confirmará.', 'Order placed! It is "Awaiting payment": send your order via WhatsApp to pay and the store will confirm it.') }}</p>
    }
    @if (actionError()) {
      <p role="alert" class="mb-4 rounded-lg bg-red-950 px-4 py-2 text-sm text-red-200">{{ actionError() }}</p>
    }
    @if (order.isLoading()) {
      <app-spinner [label]="t('Cargando pedido…', 'Loading order…')" />
    } @else if (order.error()) {
      <app-state-message kind="error" [title]="t('No pudimos cargar el pedido', 'We couldn’t load the order')" [message]="errorText()" [actionLabel]="t('Reintentar', 'Retry')" (action)="order.reload()" />
    } @else if (order.value(); as o) {
      <div class="max-w-2xl"><app-order-summary [order]="o" [link]="false" [busy]="busy()" (cancel)="cancel($event)" /></div>
    }
  `,
})
export class OrderDetailPage {
  protected readonly t = t;
  readonly id = input.required<string>();
  /** ?created=1, bound via withComponentInputBinding. */
  readonly created = input<string>();

  private readonly service = inject(OrdersService);
  protected readonly order = rxResource({ params: () => this.id(), stream: ({ params }) => this.service.get(params) });
  protected readonly errorText = computed(() => errorMessage(this.order.error()));
  protected readonly busy = signal(false);
  protected readonly actionError = signal('');

  protected cancel(o: Order): void {
    this.busy.set(true);
    this.actionError.set('');
    this.service.cancel(o.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.order.reload();
      },
      error: (e: unknown) => {
        this.actionError.set(errorMessage(e, t('No se pudo cancelar el pedido.', 'Couldn’t cancel the order.')));
        this.busy.set(false);
      },
    });
  }
}
