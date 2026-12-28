import { t } from '../../../core/i18n/i18n';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import { errorMessage } from '../../../core/api/api-client';
import { Pagination } from '../../../shared/ui/pagination';
import { Spinner } from '../../../shared/ui/spinner';
import { StateMessage } from '../../../shared/ui/state-message';
import { CartService } from '../../cart/data-access/cart.service';
import { CatalogService } from '../data-access/catalog.service';
import { categoryStyle } from '../category-style';
import { CategoryObject } from '../components/category-object';
import { ProductCard } from '../components/product-card';
import { Product, ProductSort } from '../models/catalog.models';

const PAGE_SIZE = 12;

interface Filters {
  search: string;
  category: string;
  minPrice: string;
  maxPrice: string;
  onSale: boolean;
  sort: ProductSort;
  page: number;
}

const EMPTY: Filters = { search: '', category: '', minPrice: '', maxPrice: '', onSale: false, sort: '', page: 1 };
const input = 'w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2.5';

@Component({
  selector: 'app-catalog-page',
  imports: [CategoryObject, ProductCard, Pagination, Spinner, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="relative mb-8 overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-900 px-6 py-10 sm:px-10 sm:py-14">
      <app-category-object class="hero-object" [icon]="active().icon" [style.--tone]="active().color" />
      <p class="relative text-xs font-semibold uppercase tracking-[0.3em] text-accent">{{ t('La disquera · Catálogo', 'The record store · Catalog') }}</p>
      <h1 class="relative mt-2 max-w-[12ch]">{{ t('Escarba en la caja', 'Dig through the crate') }}</h1>
      <p class="relative mt-3 max-w-md text-zinc-300">{{ t('Cada caja guarda lo suyo. Pasa por encima de una funda y mira qué sale.', 'Every crate holds its own. Hover over a sleeve and see what comes out.') }}</p>
    </section>

    <form role="search" (submit)="$event.preventDefault(); apply()" class="mb-6 space-y-3">
      <div class="flex flex-col gap-3 sm:flex-row">
        <div class="flex-1">
          <label for="q" class="sr-only">{{ t('Buscar productos', 'Search products') }}</label>
          <input id="q" type="search" [value]="draft().search" (input)="onText('search', $event)" [placeholder]="t('Buscar guitarras, vinilos…', 'Search guitars, vinyl…')" [class]="inputCls + ' focus:border-accent'" />
        </div>
        <button type="submit" class="rounded-lg bg-accent px-5 py-2.5 font-medium text-black hover:bg-accent-hover">{{ t('Buscar', 'Search') }}</button>
      </div>
      <div class="flex flex-wrap gap-2" role="group" [attr.aria-label]="t('Categoría', 'Category')">
        @for (c of chips(); track c.slug) {
          <button type="button" (click)="pickCategory(c.slug)" [attr.aria-pressed]="draft().category === c.slug" [style.--tone]="c.color"
            class="min-h-11 rounded-full border border-zinc-600 px-5 text-sm font-semibold hover:border-(--tone) aria-pressed:border-(--tone) aria-pressed:bg-(--tone) aria-pressed:text-black">{{ c.name }}</button>
        }
      </div>
      <div class="grid grid-cols-2 items-end gap-3 md:grid-cols-4">
        <div>
          <label for="min" class="mb-1 block text-xs font-medium text-zinc-300">{{ t('Precio mín.', 'Min price') }}</label>
          <input id="min" type="number" min="0" inputmode="decimal" [value]="draft().minPrice" (input)="onText('minPrice', $event)" [class]="inputCls" />
        </div>
        <div>
          <label for="max" class="mb-1 block text-xs font-medium text-zinc-300">{{ t('Precio máx.', 'Max price') }}</label>
          <input id="max" type="number" min="0" inputmode="decimal" [value]="draft().maxPrice" (input)="onText('maxPrice', $event)" [class]="inputCls" />
        </div>
        <div>
          <label for="sort" class="mb-1 block text-xs font-medium text-zinc-300">{{ t('Ordenar', 'Sort') }}</label>
          <select id="sort" (change)="onSelect('sort', $event)" [class]="inputCls">
            <option value="" [selected]="draft().sort === ''">{{ t('Relevancia', 'Relevance') }}</option>
            <option value="price_asc" [selected]="draft().sort === 'price_asc'">{{ t('Precio: menor a mayor', 'Price: low to high') }}</option>
            <option value="price_desc" [selected]="draft().sort === 'price_desc'">{{ t('Precio: mayor a menor', 'Price: high to low') }}</option>
            <option value="name" [selected]="draft().sort === 'name'">{{ t('Nombre', 'Name') }}</option>
            <option value="newest" [selected]="draft().sort === 'newest'">{{ t('Novedades', 'Newest') }}</option>
          </select>
        </div>
        <label class="flex items-center gap-2 py-2.5 text-sm font-medium">
          <input type="checkbox" [checked]="draft().onSale" (change)="onSale($event)" class="size-4 accent-accent" />
          {{ t('Solo ofertas', 'Deals only') }}
        </label>
      </div>
    </form>

    @if (addedMessage()) {
      <p role="status" class="mb-4 rounded-lg bg-emerald-950 px-4 py-2 text-sm text-emerald-300">{{ addedMessage() }}</p>
    }
    @if (cartError()) {
      <p role="alert" class="mb-4 rounded-lg bg-red-950 px-4 py-2 text-sm text-red-200">{{ cartError() }}</p>
    }

    @if (products.isLoading()) {
      <app-spinner [label]="t('Cargando productos…', 'Loading products…')" />
    } @else if (products.error()) {
      <app-state-message kind="error" [title]="t('No pudimos cargar el catálogo', 'We couldn’t load the catalog')" [message]="errorText()" [actionLabel]="t('Reintentar', 'Retry')" (action)="products.reload()" />
    } @else if (products.value(); as data) {
      @if (data.items.length === 0) {
        <app-state-message [title]="t('Sin resultados', 'No results')" [message]="t('Prueba con otra búsqueda o filtros.', 'Try another search or other filters.')" [actionLabel]="t('Limpiar filtros', 'Clear filters')" (action)="clearFilters()" />
      } @else {
        <p class="mb-4 text-sm text-zinc-300" aria-live="polite">{{ data.total }} {{ t('productos', 'products') }}</p>
        <ul class="grid grid-flow-dense grid-cols-1 gap-[clamp(1rem,0.5rem+1vw,2rem)] min-[400px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 3xl:grid-cols-5 4xl:grid-cols-6">
          @for (p of data.items; track p.id; let first = $first) {
            @let featured = first && data.items.length > 4;
            <li class="reveal" [class]="featured ? 'min-[400px]:col-span-2 md:row-span-2' : ''">
              <app-product-card [product]="p" [featured]="featured" (add)="addToCart($event)" />
            </li>
          }
        </ul>
        <app-pagination [page]="data.page" [pageSize]="data.pageSize" [total]="data.total" (pageChange)="goToPage($event)" />
      }
    }
  `,
  styles: `
    .hero-object { position: absolute; right: 2rem; top: 50%; translate: 0 -50%; width: 14rem; }
    @media (max-width: 640px) { .hero-object { right: -3rem; opacity: 0.3; } }
    @media (prefers-reduced-motion: no-preference) {
      @supports (animation-timeline: view()) {
        .reveal { animation: reveal linear both; animation-timeline: view(); animation-range: entry 0% entry 60%; }
      }
    }
    @keyframes reveal { from { opacity: 0; transform: translateY(2.5rem); } }
  `,
})
export class CatalogPage {
  protected readonly t = t;
  private readonly catalog = inject(CatalogService);
  private readonly cart = inject(CartService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly inputCls = input;

  /** Applied filters, mirrored in the URL query string. */
  private readonly params = toSignal(
    this.route.queryParamMap.pipe(
      map((p): Filters => ({
        search: p.get('search') ?? '',
        category: p.get('category') ?? '',
        minPrice: p.get('minPrice') ?? '',
        maxPrice: p.get('maxPrice') ?? '',
        onSale: p.get('onSale') === 'true',
        sort: (p.get('sort') ?? '') as ProductSort,
        page: Math.max(1, Number(p.get('page')) || 1),
      })),
    ),
    { initialValue: EMPTY },
  );

  /** Form draft (not applied until submit / select change). */
  protected readonly draft = signal<Filters>(this.params());
  protected readonly addedMessage = signal('');
  protected readonly cartError = signal('');

  private messageTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    // Keep the form in sync with the URL (back/forward) and drop stale messages.
    effect(() => {
      this.draft.set(this.params());
      this.addedMessage.set('');
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.messageTimer));
  }

  protected readonly categories = rxResource({ stream: () => this.catalog.getCategories() });
  protected readonly active = computed(() => {
    const slug = this.params().category;
    const found = this.categories.hasValue() ? this.categories.value().find((c) => c.slug === slug) : undefined;
    return categoryStyle(found ?? { slug });
  });
  protected readonly chips = computed(() => [
    { slug: '', name: t('Todo', 'All'), color: categoryStyle().color },
    // value() lanza si el recurso falló, por eso se comprueba hasValue().
    ...(this.categories.hasValue() ? this.categories.value() : []).map((c) => ({ slug: c.slug, name: c.name, color: categoryStyle(c).color })),
  ]);
  protected readonly products = rxResource({
    params: () => this.params(),
    stream: ({ params: f }) =>
      this.catalog.getProducts({
        search: f.search,
        category: f.category,
        minPrice: f.minPrice === '' ? undefined : Number(f.minPrice),
        maxPrice: f.maxPrice === '' ? undefined : Number(f.maxPrice),
        onSale: f.onSale,
        sort: f.sort,
        page: f.page,
        pageSize: PAGE_SIZE,
      }),
  });
  protected readonly errorText = computed(() => errorMessage(this.products.error()));

  protected onText(key: 'search' | 'minPrice' | 'maxPrice', e: Event): void {
    this.patch({ [key]: (e.target as HTMLInputElement).value });
  }
  protected pickCategory(category: string): void {
    this.patch({ category });
    this.apply();
  }
  protected onSelect(key: 'sort', e: Event): void {
    this.patch({ [key]: (e.target as HTMLSelectElement).value } as Partial<Filters>);
    this.apply();
  }
  protected onSale(e: Event): void {
    this.patch({ onSale: (e.target as HTMLInputElement).checked });
    this.apply();
  }
  private patch(p: Partial<Filters>): void {
    this.draft.update((d) => ({ ...d, ...p }));
  }
  protected apply(): void {
    this.navigate({ ...this.draft(), page: 1 });
  }
  protected goToPage(page: number): void {
    this.navigate({ ...this.params(), page });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  protected clearFilters(): void {
    this.draft.set(EMPTY);
    this.navigate(EMPTY);
  }
  protected addToCart(p: Product): void {
    this.cartError.set('');
    this.cart.add(p.id).subscribe({
      next: () => {
        this.addedMessage.set(t(`${p.name} añadido al carrito.`, `${p.name} added to cart.`));
        clearTimeout(this.messageTimer);
        this.messageTimer = setTimeout(() => this.addedMessage.set(''), 4000);
      },
      error: (e: unknown) => this.cartError.set(errorMessage(e, t('No se pudo añadir al carrito.', 'Couldn’t add to cart.'))),
    });
  }

  private navigate(f: Filters): void {
    void this.router.navigate([], {
      queryParams: {
        search: f.search || null,
        category: f.category || null,
        minPrice: f.minPrice || null,
        maxPrice: f.maxPrice || null,
        onSale: f.onSale ? 'true' : null,
        sort: f.sort || null,
        page: f.page > 1 ? f.page : null,
      },
    });
  }
}
