import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ImagePipe } from '../../../shared/pipes/image.pipe';
import { PriceTag } from '../../../shared/ui/price-tag';
import { Product } from '../models/catalog.models';

@Component({
  selector: 'app-product-card',
  imports: [RouterLink, PriceTag, ImagePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="group flex h-full flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm transition hover:shadow-md">
      <a [routerLink]="['/products', product().id]" class="relative block focus-visible:outline-2 focus-visible:outline-amber-600" [attr.aria-label]="'Ver ' + product().name">
        <div class="aspect-square overflow-hidden bg-zinc-100">
          <img [src]="(product().imageUrl || product().images[0]?.url) | img" [alt]="product().name" loading="lazy" class="size-full object-cover transition group-hover:scale-105" />
        </div>
      </a>
      <div class="flex flex-1 flex-col gap-2 p-4">
        <p class="text-xs font-medium uppercase tracking-wide text-amber-700">{{ product().category.name }}</p>
        <h3 class="font-semibold leading-snug">
          <a [routerLink]="['/products', product().id]" class="hover:underline">{{ product().name }}</a>
        </h3>
        <div class="mt-auto flex items-end justify-between gap-2 pt-2">
          <app-price-tag [price]="product().price" [finalPrice]="product().finalPrice" [discountPercent]="product().discountPercent" />
          @if (product().stock > 0) {
            <button type="button" (click)="add.emit(product())" class="shrink-0 rounded-lg bg-zinc-900 px-3 py-2 text-sm font-medium text-white hover:bg-amber-600" [attr.aria-label]="'Añadir ' + product().name + ' al carrito'">Añadir</button>
          } @else {
            <span class="rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-600">Agotado</span>
          }
        </div>
      </div>
    </article>
  `,
})
export class ProductCard {
  readonly product = input.required<Product>();
  readonly add = output<Product>();
}
