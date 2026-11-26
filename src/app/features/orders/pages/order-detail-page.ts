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
    <a routerLink="/orders" class="mb-4 inline-block text-sm text-zinc-600 hover:underline">← Mis pedidos</a>
    @if (created()) {
      <p role="status" class="mb-4 rounded-lg bg-emerald-50 px-4 py-2 text-sm text-emerald-800">¡Pedido realizado con éxito!</p>
    }
    @if (actionError()) {
      <p role="alert" class="mb-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-800">{{ actionError() }}</p>
    }
    @if (order.isLoading()) {
      <app-spinner label="Cargando pedido…" />
    } @else if (order.error()) {
      <app-state-message kind="error" title="No pudimos cargar el pedido" [message]="errorText()" actionLabel="Reintentar" (action)="order.reload()" />
    } @else if (order.value(); as o) {
      <div class="max-w-2xl"><app-order-summary [order]="o" [link]="false" [busy]="busy()" (cancel)="cancel($event)" /></div>
    }
  `,
})
export class OrderDetailPage {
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
        this.actionError.set(errorMessage(e, 'No se pudo cancelar el pedido.'));
        this.busy.set(false);
      },
    });
  }
}
