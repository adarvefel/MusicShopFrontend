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
const input = 'w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5';

@Component({
  selector: 'app-catalog-page',
  imports: [ProductCard, Pagination, Spinner, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mb-8 rounded-3xl bg-linear-to-br from-zinc-900 to-zinc-700 px-6 py-10 text-white sm:px-10">
      <h1 class="text-3xl font-bold tracking-tight sm:text-4xl">Tu sonido, a tu manera</h1>
      <p class="mt-2 max-w-xl text-zinc-300">Instrumentos, vinilos y accesorios seleccionados para músicos de todos los niveles.</p>
    </section>

    <form role="search" (submit)="$event.preventDefault(); apply()" class="mb-6 space-y-3">
      <div class="flex flex-col gap-3 sm:flex-row">
        <div class="flex-1">
          <label for="q" class="sr-only">Buscar productos</label>
          <input id="q" type="search" [value]="draft().search" (input)="onText('search', $event)" placeholder="Buscar guitarras, vinilos…" [class]="inputCls + ' focus:border-amber-500'" />
        </div>
        <button type="submit" class="rounded-lg bg-amber-500 px-5 py-2.5 font-medium text-white hover:bg-amber-600">Buscar</button>
      </div>
      <div class="grid grid-cols-2 items-end gap-3 md:grid-cols-5">
        <div class="col-span-2 md:col-span-1">
          <label for="cat" class="mb-1 block text-xs font-medium text-zinc-600">Categoría</label>
          <select id="cat" (change)="onSelect('category', $event)" [class]="inputCls">
            <option value="" [selected]="draft().category === ''">Todas</option>
            @for (c of categories.value() ?? []; track c.id) {
              <option [value]="c.slug" [selected]="c.slug === draft().category">{{ c.name }}</option>
            }
          </select>
        </div>
        <div>
          <label for="min" class="mb-1 block text-xs font-medium text-zinc-600">Precio mín.</label>
          <input id="min" type="number" min="0" inputmode="decimal" [value]="draft().minPrice" (input)="onText('minPrice', $event)" [class]="inputCls" />
        </div>
        <div>
          <label for="max" class="mb-1 block text-xs font-medium text-zinc-600">Precio máx.</label>
          <input id="max" type="number" min="0" inputmode="decimal" [value]="draft().maxPrice" (input)="onText('maxPrice', $event)" [class]="inputCls" />
        </div>
        <div>
          <label for="sort" class="mb-1 block text-xs font-medium text-zinc-600">Ordenar</label>
          <select id="sort" (change)="onSelect('sort', $event)" [class]="inputCls">
            <option value="" [selected]="draft().sort === ''">Relevancia</option>
            <option value="price_asc" [selected]="draft().sort === 'price_asc'">Precio: menor a mayor</option>
            <option value="price_desc" [selected]="draft().sort === 'price_desc'">Precio: mayor a menor</option>
            <option value="name" [selected]="draft().sort === 'name'">Nombre</option>
            <option value="newest" [selected]="draft().sort === 'newest'">Novedades</option>
          </select>
        </div>
        <label class="flex items-center gap-2 py-2.5 text-sm font-medium">
          <input type="checkbox" [checked]="draft().onSale" (change)="onSale($event)" class="size-4 accent-amber-500" />
          Solo ofertas
        </label>
      </div>
    </form>

    @if (addedMessage()) {
      <p role="status" class="mb-4 rounded-lg bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{{ addedMessage() }}</p>
    }
    @if (cartError()) {
      <p role="alert" class="mb-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-800">{{ cartError() }}</p>
    }

    @if (products.isLoading()) {
      <app-spinner label="Cargando productos…" />
    } @else if (products.error()) {
      <app-state-message kind="error" title="No pudimos cargar el catálogo" [message]="errorText()" actionLabel="Reintentar" (action)="products.reload()" />
    } @else if (products.value(); as data) {
      @if (data.items.length === 0) {
        <app-state-message title="Sin resultados" message="Prueba con otra búsqueda o filtros." actionLabel="Limpiar filtros" (action)="clearFilters()" />
      } @else {
        <p class="mb-4 text-sm text-zinc-600" aria-live="polite">{{ data.total }} productos</p>
        <ul class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          @for (p of data.items; track p.id) {
            <li><app-product-card [product]="p" (add)="addToCart($event)" /></li>
          }
        </ul>
        <app-pagination [page]="data.page" [pageSize]="data.pageSize" [total]="data.total" (pageChange)="goToPage($event)" />
      }
    }
  `,
})
export class CatalogPage {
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
  protected onSelect(key: 'category' | 'sort', e: Event): void {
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
        this.addedMessage.set(`${p.name} añadido al carrito.`);
        clearTimeout(this.messageTimer);
        this.messageTimer = setTimeout(() => this.addedMessage.set(''), 4000);
      },
      error: (e: unknown) => this.cartError.set(errorMessage(e, 'No se pudo añadir al carrito.')),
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
