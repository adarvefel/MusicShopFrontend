import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { errorMessage } from '../../../core/api/api-client';
import { PricePipe } from '../../../shared/pipes/price.pipe';
import { Spinner } from '../../../shared/ui/spinner';
import { Pagination } from '../../../shared/ui/pagination';
import { StateMessage } from '../../../shared/ui/state-message';
import { CatalogService } from '../../catalog/data-access/catalog.service';
import { Product } from '../../catalog/models/catalog.models';

@Component({
  selector: 'app-admin-products-page',
  imports: [PricePipe, RouterLink, Pagination, Spinner, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="mb-4 flex gap-4 text-sm font-medium" aria-label="Administración">
      <a routerLink="/admin/orders" class="hover:underline">Pedidos</a>
      <a routerLink="/admin/products" class="underline">Productos</a>
    </nav>
    <h1 class="mb-6 text-2xl font-bold tracking-tight">Productos (admin)</h1>
    @if (actionError()) { <p role="alert" class="mb-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-800">{{ actionError() }}</p> }
    @if (products.isLoading()) {
      <app-spinner label="Cargando productos…" />
    } @else if (products.error()) {
      <app-state-message kind="error" title="No se pudieron cargar los productos" [message]="errorText()" actionLabel="Reintentar" (action)="products.reload()" />
    } @else if ((products.value()?.items ?? []).length === 0) {
      <app-state-message title="No hay productos" />
    } @else {
      <div class="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
        <table class="w-full text-left text-sm">
          <caption class="sr-only">Productos</caption>
          <thead class="bg-zinc-50 text-zinc-600"><tr><th scope="col" class="p-3">Nombre</th><th scope="col" class="p-3">Precio</th><th scope="col" class="p-3">Stock</th><th scope="col" class="p-3"><span class="sr-only">Acciones</span></th></tr></thead>
          <tbody class="divide-y divide-zinc-100">
            @for (p of products.value()?.items; track p.id) {
              <tr>
                <td class="p-3">{{ p.name }}</td>
                <td class="p-3">{{ p.finalPrice | price }}</td>
                <td class="p-3">{{ p.stock }}</td>
                <td class="p-3 text-right"><button type="button" (click)="remove(p)" class="text-red-700 hover:underline" [attr.aria-label]="'Eliminar ' + p.name">Eliminar</button></td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <app-pagination [page]="page()" [pageSize]="pageSize" [total]="products.value()?.total ?? 0" (pageChange)="page.set($event)" />
    }
  `,
})
export class AdminProductsPage {
  private readonly catalog = inject(CatalogService);
  /** Backend max pageSize is 50. */
  protected readonly pageSize = 50;
  protected readonly page = signal(1);
  protected readonly products = rxResource({
    params: () => this.page(),
    stream: ({ params }) => this.catalog.getProducts({ page: params, pageSize: this.pageSize }),
  });
  protected readonly errorText = computed(() => errorMessage(this.products.error()));
  protected readonly actionError = signal('');

  protected remove(p: Product): void {
    if (!confirm(`¿Eliminar "${p.name}"?`)) return;
    this.actionError.set('');
    this.catalog.deleteProduct(p.id).subscribe({
      next: () => this.products.reload(),
      error: (e: unknown) => this.actionError.set(errorMessage(e, 'No se pudo eliminar.')),
    });
  }
}
