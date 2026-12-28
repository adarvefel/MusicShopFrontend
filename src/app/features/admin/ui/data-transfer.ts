import { t } from '../../../core/i18n/i18n';
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../../../core/api/api-client';
import { Sheet, readXlsx, writeXlsx } from '../../../shared/files/xlsx';
import { CatalogService } from '../../catalog/data-access/catalog.service';
import { Product } from '../../catalog/models/catalog.models';
import { OrdersService } from '../../orders/data-access/orders.service';
import { ORDER_STATUS_META } from '../../orders/models/order.models';
import { AdminService } from '../data-access/admin.service';
import { Range, inRange } from '../data-access/metrics';
import { ImportRow, planImport, productRows } from '../data-access/product-sheet';

const BUTTON =
  'min-h-11 rounded-full border border-zinc-500 px-5 text-sm font-semibold hover:border-accent focus-visible:outline-2 focus-visible:outline-accent-hover disabled:opacity-60';

/** Descarga de datos en Excel e importación de productos con vista previa. */
@Component({
  selector: 'app-data-transfer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <section class="mt-6 rounded-2xl border border-zinc-800 bg-zinc-900 p-4 sm:p-5" aria-labelledby="dt-title">
      <h2 id="dt-title" class="font-display text-xl">Excel</h2>
      <div class="mt-3 grid gap-6 md:grid-cols-2">
        <div>
          <h3 class="text-sm font-semibold">{{ t('Descargar', 'Download') }}</h3>
          <p class="mb-3 text-xs text-zinc-400">{{ t('El reporte trae resumen, pedidos y detalle del periodo elegido arriba, y todos los productos.', 'The report includes summary, orders and details for the period chosen above, plus all products.') }}</p>
          <div class="flex flex-wrap gap-2">
            <button type="button" [class]="button" [disabled]="busy()" (click)="downloadReport()">{{ t('Reporte del periodo', 'Period report') }}</button>
            <button type="button" [class]="button" [disabled]="busy()" (click)="downloadProducts()">{{ t('Solo productos', 'Products only') }}</button>
          </div>
        </div>
        <div>
          <label for="dt-file" class="block text-sm font-semibold">{{ t('Importar productos', 'Import products') }}</label>
          <p id="dt-help" class="mb-3 text-xs text-zinc-400">{{ t('Descarga “Solo productos”, edítalo y súbelo. Con ID se actualiza; sin ID se crea.', 'Download “Products only”, edit it and upload it. Rows with an ID are updated; without an ID they are created.') }}</p>
          <input id="dt-file" type="file" accept=".xlsx" aria-describedby="dt-help" [disabled]="busy()" (change)="preview($event)"
            class="w-full text-sm file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-full file:border-0 file:bg-zinc-800 file:px-4 file:text-zinc-100" />
        </div>
      </div>

      <p role="status" class="mt-3 text-sm text-accent">{{ message() }}</p>
      @if (error()) { <p role="alert" class="mt-2 rounded-lg bg-red-950 px-3 py-2 text-sm text-red-200">{{ error() }}</p> }

      @if (plan().length) {
        <div class="mt-3 rounded-xl border border-zinc-700 p-3">
          <p class="text-sm font-semibold">{{ t('Vista previa:', 'Preview:') }} {{ count('create') }} {{ t('nuevos', 'new') }}, {{ count('update') }} {{ t('cambios', 'changes') }}, {{ count('error') }} {{ t('con error. Todavía no se ha guardado nada.', 'with errors. Nothing has been saved yet.') }}</p>
          <ul class="mt-2 max-h-64 divide-y divide-zinc-800 overflow-y-auto text-sm" tabindex="0" [attr.aria-label]="t('Filas a importar', 'Rows to import')">
            @for (r of plan(); track r.row) {
              <li class="py-1.5" [class.text-red-300]="r.kind === 'error'">
                {{ t('Fila', 'Row') }} {{ r.row }} · <strong>{{ r.name }}</strong>:
                @switch (r.kind) {
                  @case ('create') { {{ t('se creará', 'will be created') }} }
                  @case ('update') { {{ r.changes.join(', ') }} }
                  @case ('error') { {{ r.message }} }
                }
              </li>
            }
          </ul>
          <div class="mt-3 flex flex-wrap gap-2">
            <button type="button" [disabled]="busy() || !pending().length" (click)="apply()" class="min-h-11 rounded-full bg-accent px-6 text-sm font-semibold text-black hover:bg-accent-hover disabled:opacity-60">{{ t('Aplicar', 'Apply') }} {{ pending().length }}</button>
            <button type="button" [class]="button" [disabled]="busy()" (click)="plan.set([])">{{ t('Cancelar', 'Cancel') }}</button>
          </div>
        </div>
      }
    </section>
  `,
})
export class DataTransfer {
  protected readonly t = t;
  /** Periodo que cubre el reporte. */
  readonly range = input.required<Range>();
  /** Avisa al panel para que recalcule las métricas. */
  readonly imported = output<void>();

  private readonly catalog = inject(CatalogService);
  private readonly orders = inject(OrdersService);
  private readonly admin = inject(AdminService);

  protected readonly button = BUTTON;
  protected readonly busy = signal(false);
  protected readonly message = signal('');
  protected readonly error = signal('');
  protected readonly plan = signal<ImportRow[]>([]);
  protected readonly pending = computed(() => this.plan().filter((r) => r.kind !== 'error'));

  protected count(kind: ImportRow['kind']): number {
    return this.plan().filter((r) => r.kind === kind).length;
  }

  protected downloadProducts(): Promise<void> {
    return this.run(t('Preparando archivo…', 'Preparing file…'), async () => {
      this.save('productos', [{ name: t('Productos', 'Products'), rows: productRows(await this.allProducts()) }]);
    });
  }

  protected downloadReport(): Promise<void> {
    return this.run(t('Preparando reporte…', 'Preparing report…'), async () => {
      const [everyOrder, products] = await Promise.all([firstValueFrom(this.orders.adminList()), this.allProducts()]);
      const range = this.range();
      const orders = everyOrder.filter((o) => inRange(o.createdAt, range));
      const valid = orders.filter((o) => o.status !== 'CANCELLED');
      const income = Math.round(valid.reduce((s, o) => s + o.total, 0) * 100) / 100;
      const date = (iso: string) => new Date(iso).toLocaleString(t('es-ES', 'en-US'));
      this.save('reporte', [
        {
          name: t('Resumen', 'Summary'),
          rows: [
            [t('Métrica', 'Metric'), t('Valor', 'Value')],
            [t('Desde', 'From'), range.from.toLocaleDateString(t('es-ES', 'en-US'))],
            [t('Hasta', 'To'), range.to.toLocaleDateString(t('es-ES', 'en-US'))],
            [t('Ingresos (sin cancelados)', 'Revenue (excl. cancelled)'), income],
            [t('Pedidos', 'Orders'), orders.length],
            [t('Pedidos cancelados', 'Cancelled orders'), orders.length - valid.length],
            [t('Ticket medio', 'Average order'), valid.length ? Math.round((income / valid.length) * 100) / 100 : 0],
            [t('Productos', 'Products'), products.length],
          ],
        },
        {
          name: t('Pedidos', 'Orders'),
          rows: [
            [t('Pedido', 'Order'), t('Fecha', 'Date'), t('Estado', 'Status'), 'Subtotal', t('Descuento', 'Discount'), t('Cupón', 'Coupon'), 'Total', t('Dirección', 'Address')],
            ...orders.map((o) => [String(o.id), date(o.createdAt), ORDER_STATUS_META[o.status].label, o.subtotal, o.discountTotal, o.couponCode ?? '', o.total, o.shippingAddress ?? '']),
          ],
        },
        {
          name: t('Detalle', 'Details'),
          rows: [
            [t('Pedido', 'Order'), t('Producto', 'Product'), t('Cantidad', 'Quantity'), t('Precio unitario', 'Unit price'), t('Precio final', 'Final price')],
            ...orders.flatMap((o) => o.items.map((i) => [String(o.id), i.name, i.quantity, i.unitPrice, i.finalUnitPrice])),
          ],
        },
        { name: t('Productos', 'Products'), rows: productRows(products) },
      ]);
    });
  }

  protected async preview(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.plan.set([]);
    await this.run(t('Leyendo archivo…', 'Reading file…'), async () => {
      if (file.size > 5 * 1024 * 1024) throw new Error(t('El archivo supera los 5 MB.', 'The file exceeds 5 MB.'));
      const [rows, products, categories] = await Promise.all([readXlsx(file), this.allProducts(), firstValueFrom(this.catalog.getCategories())]);
      const plan = planImport(rows, products, categories);
      this.plan.set(plan);
      if (!plan.length) return t('El archivo no tiene cambios respecto al catálogo.', 'The file has no changes compared to the catalog.');
      return '';
    });
  }

  protected apply(): Promise<void> {
    return this.run(t('Importando…', 'Importing…'), async () => {
      const failed: ImportRow[] = [];
      const rows = this.pending() as Extract<ImportRow, { kind: 'create' | 'update' }>[];
      let done = 0;
      for (const r of rows) {
        try {
          await firstValueFrom(r.kind === 'create' ? this.admin.createProduct(r.body) : this.admin.updateProduct(r.id, r.body));
          done++;
        } catch (e) {
          failed.push({ row: r.row, kind: 'error', name: r.name, message: errorMessage(e, t('No se pudo guardar.', 'Couldn’t save.')) });
        }
      }
      this.plan.set(failed);
      this.imported.emit();
      return t(`${done} productos guardados${failed.length ? `, ${failed.length} fallaron` : ''}.`, `${done} products saved${failed.length ? `, ${failed.length} failed` : ''}.`);
    });
  }

  private async run(label: string, task: () => Promise<string | void>): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    this.message.set(label);
    try {
      this.message.set((await task()) ?? '');
    } catch (e) {
      this.message.set('');
      this.error.set(errorMessage(e, t('No se pudo completar la operación.', 'Couldn’t complete the operation.')));
    } finally {
      this.busy.set(false);
    }
  }

  private async allProducts(): Promise<Product[]> {
    const all: Product[] = [];
    for (let page = 1; ; page++) {
      const data = await firstValueFrom(this.catalog.getProducts({ page, pageSize: 50, sort: 'name' }));
      all.push(...data.items);
      if (!data.items.length || all.length >= data.total) return all;
    }
  }

  private save(name: string, sheets: Sheet[]): void {
    const url = URL.createObjectURL(writeXlsx(sheets));
    const link = document.createElement('a');
    link.href = url;
    link.download = `musicshop-${name}-${new Date().toISOString().slice(0, 10)}.xlsx`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
