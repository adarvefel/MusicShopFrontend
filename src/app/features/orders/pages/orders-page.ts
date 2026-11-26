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
    <h1 class="mb-6 text-2xl font-bold tracking-tight">Mis pedidos</h1>
    @if (actionError()) {
      <p role="alert" class="mb-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-800">{{ actionError() }}</p>
    }
    @if (orders.isLoading()) {
      <app-spinner label="Cargando pedidos…" />
    } @else if (orders.error()) {
      <app-state-message kind="error" title="No pudimos cargar tus pedidos" [message]="errorText()" actionLabel="Reintentar" (action)="orders.reload()" />
    } @else if ((orders.value() ?? []).length === 0) {
      <app-state-message title="Aún no tienes pedidos" message="Cuando compres algo aparecerá aquí.">
        <a routerLink="/" class="mt-5 inline-block rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white">Ir al catálogo</a>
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
        this.actionError.set(errorMessage(e, 'No se pudo cancelar el pedido.'));
        this.busy.set(false);
      },
    });
  }
}
