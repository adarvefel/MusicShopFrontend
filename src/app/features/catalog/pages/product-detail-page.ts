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
    <a routerLink="/" class="mb-4 inline-block text-sm text-zinc-600 hover:underline">← Volver al catálogo</a>
    @if (product.isLoading()) {
      <app-spinner label="Cargando producto…" />
    } @else if (product.error()) {
      <app-state-message kind="error" title="No encontramos este producto" [message]="errorText()" actionLabel="Reintentar" (action)="product.reload()" />
    } @else if (product.value(); as p) {
      <article class="grid gap-8 md:grid-cols-2">
        <div>
          <div class="aspect-square overflow-hidden rounded-3xl bg-zinc-100">
            <img [src]="(selected() || p.imageUrl || p.images[0]?.url) | img" [alt]="p.name" class="size-full object-cover" />
          </div>
          @if (p.images.length > 1) {
            <ul class="mt-3 flex gap-2" aria-label="Imágenes del producto">
              @for (im of p.images; track im.id) {
                <li>
                  <button type="button" (click)="selected.set(im.url)" class="size-16 overflow-hidden rounded-lg border border-zinc-300" [attr.aria-label]="'Ver imagen ' + ($index + 1)">
                    <img [src]="im.url | img" alt="" class="size-full object-cover" />
                  </button>
                </li>
              }
            </ul>
          }
        </div>
        <div class="flex flex-col gap-4">
          <p class="text-sm font-medium uppercase tracking-wide text-amber-700">{{ p.category.name }}</p>
          <h1 class="text-3xl font-bold tracking-tight">{{ p.name }}</h1>
          <app-price-tag size="lg" [price]="p.price" [finalPrice]="p.finalPrice" [discountPercent]="p.discountPercent" />
          <p class="text-zinc-600">{{ p.description }}</p>
          @if (p.stock > 0) {
            <p class="text-sm" [class]="p.stock <= 5 ? 'text-amber-700' : 'text-emerald-700'">
              {{ p.stock <= 5 ? 'Últimas ' + p.stock + ' unidades' : 'En stock' }}
            </p>
            <div class="flex flex-wrap items-center gap-3">
              <label for="qty" class="sr-only">Cantidad</label>
              <input id="qty" type="number" min="1" [max]="p.stock" [value]="qty()" (input)="onQty($event, p.stock)" class="w-20 rounded-lg border border-zinc-300 px-3 py-2.5" />
              <button type="button" (click)="add()" [disabled]="adding()" class="rounded-lg bg-amber-500 px-6 py-2.5 font-medium text-white hover:bg-amber-600 disabled:opacity-60">Añadir al carrito</button>
            </div>
          } @else {
            <p class="font-medium text-red-700">Agotado</p>
          }
          @if (added()) {
            <p role="status" class="text-sm text-emerald-700">Añadido. <a routerLink="/cart" class="font-medium underline">Ver carrito</a></p>
          }
          @if (cartError()) {
            <p role="alert" class="text-sm text-red-700">{{ cartError() }}</p>
          }
        </div>
      </article>
    }
  `,
})
export class ProductDetailPage {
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
        this.cartError.set(errorMessage(e, 'No se pudo añadir al carrito.'));
        this.adding.set(false);
      },
    });
  }
}
