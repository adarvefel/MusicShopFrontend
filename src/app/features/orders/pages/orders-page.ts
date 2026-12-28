import { t } from '../../../core/i18n/i18n';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { errorMessage } from '../../../core/api/api-client';
import { Spinner } from '../../../shared/ui/spinner';
import { StateMessage } from '../../../shared/ui/state-message';
import { OrderSummary } from '../components/order-summary';
import { OrdersService } from '../data-access/orders.service';
import { Order } from '../models/order.models';

@Component({
  selector: 'app-orders-page',
  imports: [OrderSummary, RouterLink, Spinner, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="mb-6 text-2xl font-bold tracking-tight">{{ t('Mis pedidos', 'My orders') }}</h1>
    @if (actionError()) {
      <p role="alert" class="mb-4 rounded-lg bg-red-950 px-4 py-2 text-sm text-red-200">{{ actionError() }}</p>
    }
    @if (orders.isLoading()) {
      <app-spinner [label]="t('Cargando pedidos…', 'Loading orders…')" />
    } @else if (orders.error()) {
      <app-state-message kind="error" [title]="t('No pudimos cargar tus pedidos', 'We couldn’t load your orders')" [message]="errorText()" [actionLabel]="t('Reintentar', 'Retry')" (action)="orders.reload()" />
    } @else if ((orders.value() ?? []).length === 0) {
      <app-state-message [title]="t('Aún no tienes pedidos', 'No orders yet')" [message]="t('Cuando compres algo aparecerá aquí.', 'Anything you buy will show up here.')">
        <a routerLink="/catalog" class="mt-5 inline-block rounded-lg bg-accent px-4 py-2 text-sm font-medium text-black">{{ t('Ir al catálogo', 'Go to catalog') }}</a>
      </app-state-message>
    } @else {
      <ul class="space-y-4">
        @for (o of orders.value(); track o.id) {
          <li><app-order-summary [order]="o" [busy]="busy()" (cancel)="cancel($event)" /></li>
        }
      </ul>
    }
  `,
})
export class OrdersPage {
  protected readonly t = t;
  private readonly service = inject(OrdersService);
  protected readonly orders = rxResource({ stream: () => this.service.list() });
  protected readonly errorText = computed(() => errorMessage(this.orders.error()));
  protected readonly busy = signal(false);
  protected readonly actionError = signal('');

  protected cancel(o: Order): void {
    this.busy.set(true);
    this.actionError.set('');
    this.service.cancel(o.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.orders.reload();
      },
      error: (e: unknown) => {
        this.actionError.set(errorMessage(e, t('No se pudo cancelar el pedido.', 'Couldn’t cancel the order.')));
        this.busy.set(false);
      },
    });
  }
}
