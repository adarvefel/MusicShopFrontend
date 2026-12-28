import { t } from '../../../core/i18n/i18n';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { OrderStatus } from '../models/order.models';

interface Step {
  label: string;
  state: 'done' | 'current' | 'todo';
}

/** Línea de progreso del pedido: recibido → pago confirmado → enviado (o cancelado). */
@Component({
  selector: 'app-order-tracker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (status() === 'CANCELLED') {
      <p class="mt-3 flex items-center gap-2 rounded-lg bg-zinc-800 px-3 py-2 text-sm text-zinc-300"><span aria-hidden="true">✕</span> {{ t('Pedido cancelado', 'Order cancelled') }}</p>
    } @else {
      <ol class="mt-4 flex items-start" [attr.aria-label]="t('Estado del pedido', 'Order status')">
        @for (s of steps(); track s.label; let last = $last) {
          <li class="relative flex-1 text-center" [attr.aria-current]="s.state === 'current' ? 'step' : null">
            @if (!last) {
              <span class="absolute left-1/2 top-3 h-0.5 w-full" [class]="steps()[$index + 1].state === 'todo' ? 'bg-zinc-700' : 'bg-accent'" aria-hidden="true"></span>
            }
            <span
              class="relative mx-auto grid size-6 place-items-center rounded-full text-xs font-bold"
              [class]="s.state === 'done' ? 'bg-accent text-black' : s.state === 'current' ? 'bg-amber-400 text-black ring-4 ring-amber-400/25' : 'border border-zinc-600 bg-zinc-900 text-zinc-500'"
              aria-hidden="true"
            >{{ s.state === 'done' ? '✓' : $index + 1 }}</span>
            <span class="mt-1.5 block text-xs leading-tight" [class]="s.state === 'todo' ? 'text-zinc-500' : 'text-zinc-100'">{{ s.label }}<span class="sr-only"> — {{ s.state === 'done' ? t('completado', 'completed') : s.state === 'current' ? t('en curso', 'in progress') : t('pendiente', 'pending') }}</span></span>
          </li>
        }
      </ol>
    }
  `,
})
export class OrderTracker {
  protected readonly t = t;
  readonly status = input.required<OrderStatus>();

  protected readonly steps = computed<Step[]>(() => {
    const s = this.status();
    return [
      { label: t('Pedido recibido', 'Order received'), state: 'done' },
      { label: s === 'PENDING' ? t('Pendiente de pago', 'Awaiting payment') : t('Pago confirmado', 'Payment confirmed'), state: s === 'PENDING' ? 'current' : 'done' },
      { label: t('Enviado', 'Shipped'), state: s === 'SHIPPED' ? 'done' : s === 'PAID' ? 'current' : 'todo' },
    ];
  });
}
