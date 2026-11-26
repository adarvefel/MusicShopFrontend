import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { PricePipe } from '../pipes/price.pipe';

/** Final price, with struck-through original price and discount badge when discounted. */
@Component({
  selector: 'app-price-tag',
  imports: [PricePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="inline-flex flex-wrap items-baseline gap-x-2">
      <span class="font-bold" [class]="size() === 'lg' ? 'text-3xl' : 'text-lg'">{{ finalPrice() | price }}</span>
      @if (discounted()) {
        <s class="text-sm text-zinc-500"><span class="sr-only">Precio original </span>{{ price() | price }}</s>
        <span class="rounded-full bg-red-600 px-2 py-0.5 text-xs font-semibold text-white">-{{ discountPercent() }}%</span>
      }
    </span>
  `,
})
export class PriceTag {
  readonly price = input.required<number>();
  readonly finalPrice = input.required<number>();
  readonly discountPercent = input(0);
  readonly size = input<'md' | 'lg'>('md');
  protected readonly discounted = computed(() => this.discountPercent() > 0 && this.finalPrice() < this.price());
}
