import { t } from '../../../core/i18n/i18n';
import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { errorMessage } from '../../../core/api/api-client';
import { ImagePipe } from '../../../shared/pipes/image.pipe';
import { PricePipe } from '../../../shared/pipes/price.pipe';
import { Spinner } from '../../../shared/ui/spinner';
import { Pagination } from '../../../shared/ui/pagination';
import { StateMessage } from '../../../shared/ui/state-message';
import { CatalogService } from '../../catalog/data-access/catalog.service';
import { AdminNav } from '../ui/admin-nav';
import { Product } from '../../catalog/models/catalog.models';

@Component({
  selector: 'app-admin-products-page',
  imports: [DatePipe, PricePipe, RouterLink, Pagination, Spinner, StateMessage, AdminNav, ImagePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-nav />
    <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-bold tracking-tight">{{ t('Productos (admin)', 'Products (admin)') }}</h1>
      <a routerLink="/admin/products/new" class="inline-flex min-h-11 items-center rounded-full bg-accent px-5 py-2 text-sm font-semibold text-black hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover">{{ t('+ Nuevo producto', '+ New product') }}</a>
    </div>
    @if (actionError()) { <p role="alert" class="mb-4 rounded-lg bg-red-950 px-4 py-2 text-sm text-red-200">{{ actionError() }}</p> }
    @if (products.isLoading()) {
      <app-spinner [label]="t('Cargando productos…', 'Loading products…')" />
    } @else if (products.error()) {
      <app-state-message kind="error" [title]="t('No se pudieron cargar los productos', 'Couldn’t load the products')" [message]="errorText()" [actionLabel]="t('Reintentar', 'Retry')" (action)="products.reload()" />
    } @else if ((products.value()?.items ?? []).length === 0) {
      <app-state-message [title]="t('No hay productos', 'No products')" />
    } @else {
      <div class="overflow-x-auto rounded-2xl border border-zinc-700 bg-zinc-900">
        <table class="w-full text-left text-sm">
          <caption class="sr-only">{{ t('Productos', 'Products') }}</caption>
          <thead class="bg-zinc-900 text-zinc-300"><tr><th scope="col" class="p-3"><span class="sr-only">{{ t('Imagen', 'Image') }}</span></th><th scope="col" class="p-3">{{ t('Nombre', 'Name') }}</th><th scope="col" class="p-3">{{ t('Precio', 'Price') }}</th><th scope="col" class="p-3">Stock</th><th scope="col" class="p-3">{{ t('Creado', 'Created') }}</th><th scope="col" class="p-3">{{ t('Actualizado', 'Updated') }}</th><th scope="col" class="p-3"><span class="sr-only">{{ t('Acciones', 'Actions') }}</span></th></tr></thead>
          <tbody class="divide-y divide-zinc-800">
            @for (p of products.value()?.items; track p.id) {
              <tr>
                <td class="w-16 p-3"><img [src]="(p.imageUrl || p.images[0]?.url) | img" alt="" width="40" height="40" loading="lazy" class="size-10 rounded-lg bg-zinc-800 object-cover" /></td>
                <td class="p-3">{{ p.name }}</td>
                <td class="p-3">{{ p.finalPrice | price }}</td>
                <td class="p-3">{{ p.stock }}</td>
                <td class="whitespace-nowrap p-3 text-zinc-300">@if (p.createdAt) { <time [attr.datetime]="p.createdAt">{{ p.createdAt | date: 'dd/MM/yy HH:mm' }}</time> } @else { — }</td>
                <td class="whitespace-nowrap p-3 text-zinc-300">@if (p.updatedAt) { <time [attr.datetime]="p.updatedAt">{{ p.updatedAt | date: 'dd/MM/yy HH:mm' }}</time> <span class="ml-1 text-xs text-zinc-500">{{ ago(p.updatedAt) }}</span> } @else { — }</td>
                <td class="p-3 text-right"><a [routerLink]="['/admin/products', p.id]" class="mr-4 text-accent hover:underline" [attr.aria-label]="t('Editar ', 'Edit ') + p.name">{{ t('Editar', 'Edit') }}</a><button type="button" (click)="remove(p)" class="text-red-300 hover:underline" [attr.aria-label]="t('Eliminar ', 'Delete ') + p.name">{{ t('Eliminar', 'Delete') }}</button></td>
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
  protected readonly t = t;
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

  /** "hace 3 h" / "hace 2 d" para ver de un vistazo qué se tocó hace poco. */
  protected ago(iso: string): string {
    const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    if (m < 1) return t('ahora', 'now');
    if (m < 60) return t(`hace ${m} min`, `${m} min ago`);
    if (m < 1440) return t(`hace ${Math.round(m / 60)} h`, `${Math.round(m / 60)} h ago`);
    return t(`hace ${Math.round(m / 1440)} d`, `${Math.round(m / 1440)} d ago`);
  }

  protected remove(p: Product): void {
    if (!confirm(t(`¿Eliminar "${p.name}"?`, `Delete "${p.name}"?`))) return;
    this.actionError.set('');
    this.catalog.deleteProduct(p.id).subscribe({
      next: () => this.products.reload(),
      error: (e: unknown) => this.actionError.set(errorMessage(e, t('No se pudo eliminar.', 'Couldn’t delete.'))),
    });
  }
}
