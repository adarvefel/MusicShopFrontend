import { t } from '../../../core/i18n/i18n';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { errorMessage } from '../../../core/api/api-client';
import { ImagePipe } from '../../../shared/pipes/image.pipe';
import { PriceTag } from '../../../shared/ui/price-tag';
import { Spinner } from '../../../shared/ui/spinner';
import { StateMessage } from '../../../shared/ui/state-message';
import { CartService } from '../../cart/data-access/cart.service';
import { CatalogService } from '../data-access/catalog.service';

@Component({
  selector: 'app-product-detail-page',
  imports: [RouterLink, PriceTag, ImagePipe, Spinner, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/catalog" class="mb-4 inline-block text-sm text-zinc-300 hover:underline">{{ t('← Volver al catálogo', '← Back to catalog') }}</a>
    @if (product.isLoading()) {
      <app-spinner [label]="t('Cargando producto…', 'Loading product…')" />
    } @else if (product.error()) {
      <app-state-message kind="error" [title]="t('No encontramos este producto', 'We couldn’t find this product')" [message]="errorText()" [actionLabel]="t('Reintentar', 'Retry')" (action)="product.reload()" />
    } @else if (product.value(); as p) {
      <article class="grid gap-8 md:grid-cols-[repeat(2,minmax(0,1fr))] md:gap-[clamp(2rem,4vw,4rem)]">
        <div>
          <div class="aspect-square overflow-hidden rounded-3xl bg-zinc-800">
            <img [src]="(selected() || p.imageUrl || p.images[0]?.url) | img" [alt]="p.name" class="size-full object-cover" />
          </div>
          @if (p.images.length > 1) {
            <ul class="mt-3 flex gap-2" [attr.aria-label]="t('Imágenes del producto', 'Product images')">
              @for (im of p.images; track im.id) {
                <li>
                  <button type="button" (click)="selected.set(im.url)" class="size-16 overflow-hidden rounded-lg border border-zinc-700" [attr.aria-label]="t('Ver imagen ', 'View image ') + ($index + 1)">
                    <img [src]="im.url | img" alt="" class="size-full object-cover" />
                  </button>
                </li>
              }
            </ul>
          }
        </div>
        <div class="flex flex-col gap-4">
          <p class="text-sm font-medium uppercase tracking-wide text-zinc-300">{{ p.category.name }}</p>
          <h1 class="text-3xl font-bold tracking-tight">{{ p.name }}</h1>
          <app-price-tag size="lg" [price]="p.price" [finalPrice]="p.finalPrice" [discountPercent]="p.discountPercent" />
          <p class="text-zinc-300">{{ p.description }}</p>
          @if (p.stock > 0) {
            <p class="text-sm" [class]="p.stock <= 5 ? 'text-zinc-300' : 'text-emerald-300'">
              {{ p.stock <= 5 ? t('Últimas ', 'Last ') + p.stock + t(' unidades', ' units') : t('En stock', 'In stock') }}
            </p>
            <div class="flex flex-wrap items-center gap-3">
              <label for="qty" class="sr-only">{{ t('Cantidad', 'Quantity') }}</label>
              <input id="qty" type="number" min="1" [max]="p.stock" [value]="qty()" (input)="onQty($event, p.stock)" class="w-20 rounded-lg border border-zinc-700 px-3 py-2.5" />
              <button type="button" (click)="add()" [disabled]="adding()" class="rounded-lg bg-accent px-6 py-2.5 font-medium text-black hover:bg-accent-hover disabled:opacity-60">{{ t('Añadir al carrito', 'Add to cart') }}</button>
            </div>
          } @else {
            <div role="status" class="rounded-xl border-2 border-red-300/80 bg-red-700 px-4 py-3 text-center font-bold uppercase tracking-[0.25em] text-white">{{ t('Agotado', 'Sold out') }}<span class="mt-1 block text-xs font-medium normal-case tracking-normal text-red-100">{{ t('Por ahora no hay unidades disponibles de este producto.', 'There are no units of this product available right now.') }}</span></div>
          }
          @if (added()) {
            <p role="status" class="text-sm text-emerald-300">{{ t('Añadido.', 'Added.') }} <a routerLink="/cart" class="font-medium underline">{{ t('Ver carrito', 'View cart') }}</a></p>
          }
          @if (cartError()) {
            <p role="alert" class="text-sm text-red-300">{{ cartError() }}</p>
          }
        </div>
      </article>
    }
  `,
})
export class ProductDetailPage {
  protected readonly t = t;
  /** Bound from the route param via withComponentInputBinding. */
  readonly id = input.required<string>();

  private readonly catalog = inject(CatalogService);
  private readonly cart = inject(CartService);

  protected readonly qty = signal(1);
  protected readonly selected = signal<string | null>(null);
  protected readonly added = signal(false);
  protected readonly adding = signal(false);
  protected readonly cartError = signal('');
  protected readonly product = rxResource({
    params: () => this.id(),
    stream: ({ params }) => this.catalog.getProduct(params),
  });
  protected readonly errorText = computed(() => errorMessage(this.product.error()));

  protected onQty(e: Event, max: number): void {
    this.setQty((e.target as HTMLInputElement).value, max);
  }

  protected setQty(raw: string, max: number): void {
    this.qty.set(Math.min(max, Math.max(1, Math.floor(Number(raw)) || 1)));
  }

  protected add(): void {
    const p = this.product.value();
    if (!p) return;
    this.adding.set(true);
    this.cartError.set('');
    this.cart.add(p.id, this.qty()).subscribe({
      next: () => {
        this.added.set(true);
        this.adding.set(false);
      },
      error: (e: unknown) => {
        this.cartError.set(errorMessage(e, t('No se pudo añadir al carrito.', 'Couldn’t add to cart.')));
        this.adding.set(false);
      },
    });
  }
}
