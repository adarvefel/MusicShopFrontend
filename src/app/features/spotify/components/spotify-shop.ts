import { t } from '../../../core/i18n/i18n';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, concatMap, distinctUntilChanged, forkJoin, from, last, map, of, switchMap, tap } from 'rxjs';
import { errorMessage } from '../../../core/api/api-client';
import { AuthService } from '../../../core/auth/auth.service';
import { PricePipe } from '../../../shared/pipes/price.pipe';
import { ImagePipe } from '../../../shared/pipes/image.pipe';
import { CartService } from '../../cart/data-access/cart.service';
import { ProductCard } from '../../catalog/components/product-card';
import { CatalogService } from '../../catalog/data-access/catalog.service';
import { Product } from '../../catalog/models/catalog.models';
import { Recommendation } from '../data-access/genre-map';

interface Group {
  reco: Recommendation;
  products: Product[];
}

/** Productos reales según tu gusto + combo "tu banda ideal" con botón de añadir todo. */
@Component({
  selector: 'app-spotify-shop',
  imports: [RouterLink, ProductCard, PricePipe, ImagePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (groups().length === 0 && searching()) {
      <p class="mt-2 text-sm text-zinc-300" role="status">{{ t('Buscando géneros…', 'Looking up genres…') }}</p>
    } @else if (groups().length === 0 && loading()) {
      <div class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true" [attr.aria-label]="t('Buscando instrumentos para ti', 'Finding instruments for you')">
        @for (n of [1, 2, 3, 4]; track n) {
          <div class="animate-pulse motion-reduce:animate-none overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900">
            <div class="aspect-square bg-zinc-800"></div>
            <div class="space-y-2 p-4"><div class="h-3 w-1/3 rounded bg-zinc-800"></div><div class="h-4 w-3/4 rounded bg-zinc-800"></div></div>
          </div>
        }
      </div>
    } @else if (groups().length === 0) {
      <p class="mt-2 text-sm text-zinc-300">
        {{ emptyMessage() }}
        <a routerLink="/catalog" class="text-accent underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover">{{ t('Explorar el catálogo', 'Browse the catalog') }}</a>
      </p>
    } @else {
      @if (combo().length > 1) {
        <div class="mt-4 overflow-hidden rounded-3xl border border-accent/40 bg-gradient-to-br from-emerald-950/60 via-zinc-900 to-zinc-900 p-5 md:p-7">
          <p class="text-xs font-medium uppercase tracking-[0.2em] text-accent">{{ t('Tu banda ideal', 'Your dream band') }}</p>
          <h3 class="mt-1 font-display text-2xl text-zinc-50">{{ t('Arma tu set completo', 'Build your full set') }}</h3>
          <p class="mt-1 max-w-[60ch] text-sm text-zinc-300">{{ t('Un instrumento de cada estilo que más escuchas, listo para llevar.', 'One instrument for each style you listen to most, ready to go.') }}</p>

          <ul class="mt-4 flex snap-x gap-3 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 sm:overflow-visible" [attr.aria-label]="t('Instrumentos del combo', 'Bundle instruments')">
            @for (p of combo(); track p.id) {
              <li class="flex w-64 shrink-0 snap-start items-center gap-3 rounded-2xl border border-zinc-700 bg-black/30 p-3 sm:w-auto">
                <img [src]="(p.imageUrl || p.images[0]?.url) | img" alt="" width="56" height="56" loading="lazy" class="size-14 shrink-0 rounded-lg object-cover" />
                <div class="min-w-0">
                  <p class="truncate text-xs uppercase tracking-wide text-zinc-400">{{ p.category.name }}</p>
                  <p class="truncate text-sm font-semibold text-zinc-50">{{ p.name }}</p>
                  <p class="text-sm font-bold tabular-nums text-accent">{{ p.finalPrice | price }}</p>
                </div>
              </li>
            }
          </ul>

          <div class="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p class="text-zinc-300">Total: <span class="text-2xl font-bold tabular-nums text-zinc-50">{{ comboTotal() | price }}</span></p>
            <button
              type="button"
              (click)="addCombo()"
              [disabled]="adding()"
              class="min-h-11 w-full rounded-full bg-accent px-6 py-2.5 text-sm font-semibold text-black hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover disabled:opacity-60 sm:w-auto"
            >
              {{ adding() ? t('Añadiendo…', 'Adding…') : t('Añadir todo al carrito', 'Add all to cart') }}
            </button>
          </div>
          <p class="mt-2 min-h-5 text-sm" role="status" [class]="comboError() ? 'text-red-300' : 'text-accent'">{{ comboError() || comboDone() }}</p>
        </div>
      }

      @for (g of groups(); track g.reco.slug) {
        <div class="mt-8">
          <div class="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h3 class="font-display text-xl text-zinc-50">{{ g.reco.name }}</h3>
              <p class="text-sm text-zinc-300">{{ t('Por tu gusto en', 'Because you like') }} {{ g.reco.genres.join(', ') }}</p>
            </div>
            <a [routerLink]="['/catalog']" [queryParams]="{ category: g.reco.slug }" class="inline-flex min-h-11 items-center text-sm font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover">{{ t('Ver todo →', 'See all →') }}</a>
          </div>
          <ul class="-mx-4 mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
            @for (p of g.products; track p.id) {
              <li class="w-56 shrink-0 snap-start sm:w-auto"><app-product-card [product]="p" (add)="addOne($event)" /></li>
            }
          </ul>
        </div>
      }
      <p class="mt-3 min-h-5 text-sm" role="status" [class]="oneError() ? 'text-red-300' : 'text-accent'">{{ oneError() || oneDone() }}</p>
    }
  `,
})
export class SpotifyShop {
  protected readonly t = t;
  private readonly catalog = inject(CatalogService);
  private readonly cart = inject(CartService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  readonly recos = input<Recommendation[]>([]);

  /** Aún se están buscando géneros: no hay que dar la lista por vacía. */
  readonly searching = input(false);
  /** La búsqueda de géneros falló. */
  readonly unavailable = input(false);

  private readonly fetched = signal<{ slug: string; products: Product[] }[]>([]);
  /** Productos ya pedidos, en el orden y con los géneros de las recomendaciones actuales. */
  protected readonly groups = computed<Group[]>(() =>
    this.recos()
      .slice(0, 3)
      .flatMap((reco) => {
        const products = this.fetched().find((g) => g.slug === reco.slug)?.products ?? [];
        return products.length > 0 ? [{ reco, products }] : [];
      }),
  );
  protected readonly emptyMessage = computed(() => {
    if (this.failed()) return t('No pudimos cargar productos ahora mismo.', 'We couldn’t load products right now.');
    if (this.unavailable()) return t('No podemos recomendarte instrumentos sin conocer tus géneros.', 'We can’t recommend instruments without knowing your genres.');
    return t('Escucha más música para recibir recomendaciones de instrumentos.', 'Listen to more music to get instrument recommendations.');
  });
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly adding = signal(false);
  protected readonly comboError = signal('');
  protected readonly comboDone = signal('');
  protected readonly oneError = signal('');
  protected readonly oneDone = signal('');

  /** Un producto con stock por cada categoría recomendada (máx. 3). */
  protected readonly combo = computed(() =>
    this.groups()
      .map((g) => g.products.find((p) => p.stock > 0))
      .filter((p): p is Product => !!p),
  );
  protected readonly comboTotal = computed(() => this.combo().reduce((s, p) => s + p.finalPrice, 0));

  constructor() {
    toObservable(this.recos)
      .pipe(
        // Solo se vuelve a pedir si cambian las categorías, no sus géneros ni su orden.
        map((recos) => recos.slice(0, 3).map((r) => r.slug).sort().join(',')),
        distinctUntilChanged(),
        tap(() => {
          this.loading.set(true);
          this.failed.set(false);
          this.comboDone.set('');
          this.comboError.set('');
        }),
        switchMap((key) => {
          if (!key) return of([]);
          return forkJoin(
            key.split(',').map((slug) =>
              this.catalog.getProducts({ category: slug, pageSize: 4, sort: 'newest' }).pipe(
                map((r) => ({ slug, products: r.items })),
                catchError(() => {
                  this.failed.set(true);
                  return of({ slug, products: [] as Product[] });
                }),
              ),
            ),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((gs) => {
        this.fetched.set(gs);
        this.loading.set(false);
      });
  }

  protected addOne(p: Product): void {
    this.oneError.set('');
    this.cart.add(p.id).subscribe({
      next: () => this.oneDone.set(t(`${p.name} añadido al carrito.`, `${p.name} added to cart.`)),
      error: (e: unknown) => this.oneError.set(errorMessage(e, t('No se pudo añadir al carrito.', 'Couldn’t add to cart.'))),
    });
  }

  protected addCombo(): void {
    this.comboError.set('');
    this.comboDone.set('');
    if (!this.auth.isAuthenticated()) {
      this.cart.add(this.combo()[0].id).subscribe(); // redirige a login
      return;
    }
    this.adding.set(true);
    from(this.combo())
      .pipe(
        concatMap((p) => this.cart.add(p.id)),
        last(null, null),
      )
      .subscribe({
        next: () => {
          this.adding.set(false);
          this.comboDone.set(t('¡Tu banda está en el carrito!', 'Your band is in the cart!'));
        },
        error: (e: unknown) => {
          this.adding.set(false);
          this.comboError.set(errorMessage(e, t('No se pudo añadir el combo al carrito.', 'Couldn’t add the bundle to the cart.')));
        },
        complete: () => this.adding.set(false),
      });
  }
}
