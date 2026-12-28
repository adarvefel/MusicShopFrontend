import { t } from '../../../core/i18n/i18n';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ImagePipe } from '../../../shared/pipes/image.pipe';
import { PriceTag } from '../../../shared/ui/price-tag';
import { categoryStyle } from '../category-style';
import { Product } from '../models/catalog.models';
import { CategoryObject } from './category-object';

/** Producto en una funda de la que asoma un objeto de su categoría y sale al pasar el cursor o enfocar. */
@Component({
  selector: 'app-product-card',
  imports: [RouterLink, PriceTag, ImagePipe, CategoryObject],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block h-full', '[style.--tone]': 'look().color', '[class.featured]': 'featured()' },
  template: `
    <article class="card flex h-full flex-col">
      <div class="stage">
        <app-category-object class="object" [icon]="look().icon" />
        <a class="sleeve" tabindex="-1" aria-hidden="true" [routerLink]="['/products', product().id]">
          <img [src]="(product().imageUrl || product().images[0]?.url) | img" alt="" [attr.loading]="featured() ? 'eager' : 'lazy'" [attr.fetchpriority]="featured() ? 'high' : null" [class.grayscale]="product().stock === 0" />
          @if (product().stock === 0) {
            <span class="stamp" role="status">{{ t('Agotado', 'Sold out') }}</span>
          } @else if (product().stock <= 5) {
            <span class="tag">{{ t('¡Quedan', 'Only') }} {{ product().stock }}{{ t('!', ' left!') }}</span>
          }
        </a>
      </div>
      <div class="flex flex-1 flex-col gap-1.5 pt-3">
        <p class="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-zinc-300">
          <span class="dot" aria-hidden="true"></span>{{ product().category.name }}
        </p>
        <h3 class="font-display leading-snug" [class]="featured() ? 'text-2xl sm:text-3xl' : 'text-lg'">
          <a [routerLink]="['/products', product().id]" class="hover:underline">{{ product().name }}</a>
        </h3>
        @if (featured()) {
          <p class="line-clamp-2 max-w-prose text-sm text-zinc-400">{{ product().description }}</p>
        }
        <div class="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
          <app-price-tag [price]="product().price" [finalPrice]="product().finalPrice" [discountPercent]="product().discountPercent" />
          @if (product().stock > 0) {
            <button type="button" (click)="add.emit(product())" class="min-h-11 shrink-0 rounded-full border border-zinc-500 px-4 text-sm font-semibold hover:border-accent hover:bg-accent hover:text-black" [attr.aria-label]="t('Añadir ', 'Add ') + product().name + t(' al carrito', ' to cart')">{{ t('Añadir', 'Add') }}</button>
          }
        </div>
      </div>
    </article>
  `,
  styles: `
    .stage { position: relative; padding-top: 24%; }
    .object { position: absolute; top: 0; left: 19%; width: 62%; }
    .sleeve {
      position: relative; display: block; aspect-ratio: 1; overflow: hidden; border-radius: 0.75rem;
      background: #27272a; border-bottom: 4px solid var(--tone); box-shadow: 0 -8px 24px rgb(0 0 0 / 0.55);
    }
    .sleeve img { width: 100%; height: 100%; object-fit: cover; }
    .dot { width: 0.55rem; height: 0.55rem; border-radius: 50%; background: var(--tone); }
    .tag, .stamp { position: absolute; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; }
    .tag { left: 0.5rem; bottom: 0.5rem; padding: 0.15rem 0.6rem; border-radius: 99px; font-size: 0.7rem; background: var(--tone); color: #000; }
    .stamp { left: -10%; right: -10%; top: 50%; translate: 0 -50%; rotate: -8deg; padding: 0.55rem 0; text-align: center; font-size: 1.05rem; letter-spacing: 0.3em; background: #b91c1c; color: #fff; box-shadow: 0 4px 14px rgb(0 0 0 / 0.5); border-block: 2px solid rgb(255 255 255 / 0.85); }
    @media (prefers-reduced-motion: no-preference) {
      .object { transition: translate 450ms cubic-bezier(0.23, 1, 0.32, 1), rotate 450ms cubic-bezier(0.23, 1, 0.32, 1); }
      .sleeve { transition: translate 450ms cubic-bezier(0.23, 1, 0.32, 1); }
      .card:hover .object, .card:focus-within .object { translate: 0 -12%; rotate: -6deg; }
      .card:hover .sleeve, .card:focus-within .sleeve { translate: 0 3px; }
    }
  `,
})
export class ProductCard {
  protected readonly t = t;
  readonly product = input.required<Product>();
  readonly featured = input(false);
  readonly add = output<Product>();
  protected readonly look = computed(() => categoryStyle(this.product().category));
}
