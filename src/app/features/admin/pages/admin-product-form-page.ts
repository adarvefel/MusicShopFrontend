import { t } from '../../../core/i18n/i18n';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../../../core/api/api-client';
import { ImagePipe } from '../../../shared/pipes/image.pipe';
import { Spinner } from '../../../shared/ui/spinner';
import { CatalogService } from '../../catalog/data-access/catalog.service';
import { Product, ProductImage } from '../../catalog/models/catalog.models';
import { AdminService, ProductInput } from '../data-access/admin.service';
import { AdminNav } from '../ui/admin-nav';
import { AlbumImport, ImportedAlbum } from '../ui/album-import';

interface PendingImage {
  file: File;
  preview: string;
}

const pad = (n: number) => String(n).padStart(2, '0');
function toLocalInput(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const INPUT =
  'w-full rounded-lg border border-zinc-600 bg-zinc-900 px-3 py-2.5 text-zinc-100 outline-none focus:border-accent aria-[invalid=true]:border-red-400';

/** Crear (/admin/products/new) y editar (/admin/products/:id) producto, con subida de imágenes firmada por el backend. */
@Component({
  selector: 'app-admin-product-form-page',
  imports: [ReactiveFormsModule, RouterLink, Spinner, AdminNav, ImagePipe, AlbumImport],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-nav />
    <a routerLink="/admin/products" class="text-sm text-zinc-300 hover:underline">{{ t('← Volver a productos', '← Back to products') }}</a>
    <h1 class="mb-6 mt-2 text-2xl font-bold tracking-tight">{{ currentId() ? t('Editar producto', 'Edit product') : t('Nuevo producto', 'New product') }}</h1>

    @if (loadingProduct()) {
      <app-spinner [label]="t('Cargando producto…', 'Loading product…')" />
    } @else {
      @if (!currentId()) {
        <app-album-import (picked)="applyAlbum($event)" />
      }
      <form [formGroup]="form" (ngSubmit)="save()" class="grid gap-6 lg:grid-cols-[1fr_22rem]" novalidate>
        <div class="space-y-4">
          <div>
            <label for="name" class="mb-1 block text-sm text-zinc-300">{{ t('Nombre', 'Name') }}</label>
            <input id="name" type="text" formControlName="name" [class]="input" [attr.aria-invalid]="bad('name')" />
            @if (bad('name')) { <p class="mt-1 text-sm text-red-300">{{ t('Introduce un nombre (máx. 120 caracteres).', 'Enter a name (max 120 characters).') }}</p> }
          </div>
          <div>
            <label for="description" class="mb-1 block text-sm text-zinc-300">{{ t('Descripción', 'Description') }}</label>
            <textarea id="description" rows="5" formControlName="description" [class]="input" [attr.aria-invalid]="bad('description')"></textarea>
            @if (bad('description')) { <p class="mt-1 text-sm text-red-300">{{ t('Escribe una descripción.', 'Write a description.') }}</p> }
          </div>
          <div class="grid gap-4 sm:grid-cols-3">
            <div>
              <label for="price" class="mb-1 block text-sm text-zinc-300">{{ t('Precio (COP)', 'Price (COP)') }}</label>
              <input id="price" type="number" step="0.01" min="0" inputmode="decimal" formControlName="price" [class]="input" [attr.aria-invalid]="bad('price')" />
              @if (bad('price')) { <p class="mt-1 text-sm text-red-300">{{ t('Precio mayor que 0.', 'Price greater than 0.') }}</p> }
            </div>
            <div>
              <label for="stock" class="mb-1 block text-sm text-zinc-300">Stock</label>
              <input id="stock" type="number" step="1" min="0" inputmode="numeric" formControlName="stock" [class]="input" [attr.aria-invalid]="bad('stock')" />
              @if (bad('stock')) { <p class="mt-1 text-sm text-red-300">{{ t('Entero ≥ 0.', 'Whole number ≥ 0.') }}</p> }
            </div>
            <div>
              <label for="category" class="mb-1 block text-sm text-zinc-300">{{ t('Categoría', 'Category') }}</label>
              <select id="category" formControlName="categoryId" [class]="input" [attr.aria-invalid]="bad('categoryId')">
                <option value="">{{ t('Elige…', 'Choose…') }}</option>
                @for (c of categories.value() ?? []; track c.id) { <option [value]="c.id">{{ c.name }}</option> }
              </select>
              @if (bad('categoryId')) { <p class="mt-1 text-sm text-red-300">{{ t('Elige una categoría.', 'Choose a category.') }}</p> }
            </div>
          </div>

          <fieldset class="rounded-2xl border border-zinc-800 p-4">
            <legend class="px-2 text-sm font-medium text-zinc-200">{{ t('Descuento (opcional)', 'Discount (optional)') }}</legend>
            <div class="grid gap-4 sm:grid-cols-3">
              <div>
                <label for="disc" class="mb-1 block text-sm text-zinc-300">{{ t('Porcentaje (0-100)', 'Percentage (0-100)') }}</label>
                <input id="disc" type="number" min="0" max="100" step="1" formControlName="discountPercent" [class]="input" [attr.aria-invalid]="bad('discountPercent')" />
              </div>
              <div>
                <label for="dstart" class="mb-1 block text-sm text-zinc-300">{{ t('Desde', 'From') }}</label>
                <input id="dstart" type="datetime-local" formControlName="discountStartsAt" [class]="input" />
              </div>
              <div>
                <label for="dend" class="mb-1 block text-sm text-zinc-300">{{ t('Hasta', 'To') }}</label>
                <input id="dend" type="datetime-local" formControlName="discountEndsAt" [class]="input" />
              </div>
            </div>
          </fieldset>
        </div>

        <!-- Imágenes -->
        <aside class="space-y-3" aria-labelledby="img-title">
          <h2 id="img-title" class="font-display text-xl">{{ t('Imágenes', 'Images') }}</h2>
          <p class="text-xs text-zinc-400">{{ t('JPG, PNG, WEBP o AVIF · máx. 5 MB. La primera es la principal.', 'JPG, PNG, WEBP or AVIF · max 5 MB. The first one is the main image.') }}</p>

          @if (images().length || pending().length) {
            <ul class="grid grid-cols-3 gap-2">
              @for (im of images(); track im.id) {
                <li class="group relative aspect-square overflow-hidden rounded-xl border border-zinc-700 bg-zinc-900">
                  <img [src]="im.url | img" alt="" class="size-full object-cover" />
                  <button type="button" (click)="removeImage(im)" [disabled]="busy()" class="absolute right-1 top-1 grid size-8 place-items-center rounded-full bg-black/75 text-sm text-white hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-accent-hover" [attr.aria-label]="t('Quitar imagen guardada', 'Remove saved image')">✕</button>
                </li>
              }
              @for (p of pending(); track p.preview) {
                <li class="relative aspect-square overflow-hidden rounded-xl border border-dashed border-accent bg-zinc-900">
                  <img [src]="p.preview" alt="" class="size-full object-cover opacity-80" />
                  <span class="absolute bottom-1 left-1 rounded bg-black/75 px-1.5 text-[0.65rem] text-accent">{{ t('Nueva', 'New') }}</span>
                  <button type="button" (click)="removePending(p)" [disabled]="busy()" class="absolute right-1 top-1 grid size-8 place-items-center rounded-full bg-black/75 text-sm text-white hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-accent-hover" [attr.aria-label]="t('Descartar imagen nueva', 'Discard new image')">✕</button>
                </li>
              }
            </ul>
          }

          <label class="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-zinc-600 p-4 text-center text-sm text-zinc-300 hover:border-accent hover:text-accent focus-within:outline-2 focus-within:outline-accent-hover">
            <span aria-hidden="true" class="text-2xl">＋</span>
            {{ t('Añadir imágenes', 'Add images') }}
            <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple class="sr-only" (change)="onFiles($event)" [disabled]="busy()" />
          </label>
          @if (fileError()) { <p role="alert" class="text-sm text-red-300">{{ fileError() }}</p> }
        </aside>

        <div class="space-y-3 lg:col-span-2">
          @if (error()) { <p role="alert" class="rounded-lg bg-red-950 px-4 py-2 text-sm text-red-200">{{ error() }}</p> }
          @if (progress()) { <p role="status" class="text-sm text-accent">{{ progress() }}</p> }
          <div class="flex flex-wrap gap-3">
            <button type="submit" [disabled]="busy()" class="min-h-11 rounded-full bg-accent px-6 py-2.5 text-sm font-semibold text-black hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover disabled:opacity-60">
              {{ busy() ? t('Guardando…', 'Saving…') : currentId() ? t('Guardar cambios', 'Save changes') : t('Crear producto', 'Create product') }}
            </button>
            <a routerLink="/admin/products" class="inline-flex min-h-11 items-center rounded-full border border-zinc-600 px-6 py-2.5 text-sm hover:border-accent">{{ t('Cancelar', 'Cancel') }}</a>
          </div>
        </div>
      </form>
    }
  `,
})
export class AdminProductFormPage {
  protected readonly t = t;
  /** Parámetro de ruta :id (ausente en /new) vía withComponentInputBinding. */
  readonly id = input<string>();

  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly catalog = inject(CatalogService);
  private readonly admin = inject(AdminService);
  private readonly router = inject(Router);

  protected readonly input = INPUT;
  protected readonly categories = rxResource({ stream: () => this.catalog.getCategories() });

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    description: ['', [Validators.required]],
    price: [0, [Validators.required, Validators.min(0.01)]],
    stock: [0, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]],
    categoryId: ['', [Validators.required]],
    discountPercent: [0, [Validators.min(0), Validators.max(100)]],
    discountStartsAt: [''],
    discountEndsAt: [''],
  });

  protected readonly images = signal<ProductImage[]>([]);
  protected readonly pending = signal<PendingImage[]>([]);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly fileError = signal('');
  protected readonly progress = signal('');
  protected readonly loadingProduct = signal(false);
  /** Id del producto recién creado (si fallaron imágenes, seguimos en modo edición). */
  private readonly createdId = signal<string | number | null>(null);
  protected readonly currentId = computed<string | number | null>(() => this.createdId() ?? this.id() ?? null);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.pending().forEach((p) => URL.revokeObjectURL(p.preview)));

    effect(() => {
      const id = this.id();
      if (!id) return;
      this.loadingProduct.set(true);
      this.catalog.getProduct(id).subscribe({
        next: (p) => {
          this.fill(p);
          this.loadingProduct.set(false);
        },
        error: (e: unknown) => {
          this.error.set(errorMessage(e, t('No se pudo cargar el producto.', 'Couldn’t load the product.')));
          this.loadingProduct.set(false);
        },
      });
    });
  }

  protected bad(name: 'name' | 'description' | 'price' | 'stock' | 'categoryId' | 'discountPercent'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  /** Portada añadida por la última importación, para reemplazarla si se elige otro álbum. */
  private importedCover?: PendingImage;

  protected applyAlbum(album: ImportedAlbum): void {
    this.form.patchValue({ name: album.name, description: album.description });
    this.form.controls.name.markAsDirty();
    this.form.controls.description.markAsDirty();
    if (this.importedCover) this.removePending(this.importedCover);
    this.importedCover = undefined;
    if (!album.cover) return;
    const msg = this.admin.validateImage(album.cover);
    this.fileError.set(msg ?? '');
    if (msg) return;
    const cover = { file: album.cover, preview: URL.createObjectURL(album.cover) };
    this.importedCover = cover;
    this.pending.update((l) => [cover, ...l]);
  }

  protected onFiles(e: Event): void {
    const input = e.target as HTMLInputElement;
    this.fileError.set('');
    const errors: string[] = [];
    const ok: PendingImage[] = [];
    for (const file of Array.from(input.files ?? [])) {
      const msg = this.admin.validateImage(file);
      if (msg) errors.push(msg);
      else ok.push({ file, preview: URL.createObjectURL(file) });
    }
    if (errors.length) this.fileError.set(errors.join(' '));
    this.pending.update((l) => [...l, ...ok]);
    input.value = '';
  }

  protected removePending(p: PendingImage): void {
    URL.revokeObjectURL(p.preview);
    this.pending.update((l) => l.filter((x) => x !== p));
  }

  protected removeImage(im: ProductImage): void {
    const id = this.currentId();
    if (!id || !confirm(t('¿Quitar esta imagen del producto?', 'Remove this image from the product?'))) return;
    this.busy.set(true);
    this.admin.deleteImage(id, im.id).subscribe({
      next: () => {
        this.images.update((l) => l.filter((x) => x.id !== im.id));
        this.busy.set(false);
      },
      error: (e: unknown) => {
        this.error.set(errorMessage(e, t('No se pudo quitar la imagen.', 'Couldn’t remove the image.')));
        this.busy.set(false);
      },
    });
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.error.set('');
    this.progress.set('');
    this.busy.set(true);
    try {
      const body = this.payload();
      const existing = this.currentId();
      let id: string | number;
      if (existing) {
        await firstValueFrom(this.admin.updateProduct(existing, body));
        id = existing;
      } else {
        const created = await firstValueFrom(this.admin.createProduct(body));
        id = created.id;
        this.createdId.set(id);
      }
      await this.uploadPending(id);
      void this.router.navigate(['/admin/products']);
    } catch (e) {
      this.error.set(errorMessage(e, t('No se pudo guardar el producto.', 'Couldn’t save the product.')));
    } finally {
      this.busy.set(false);
      this.progress.set('');
    }
  }

  /** Sube de una en una; las que fallan se quedan en la lista para reintentar sin duplicar el producto. */
  private async uploadPending(id: string | number): Promise<void> {
    const queue = [...this.pending()];
    for (let i = 0; i < queue.length; i++) {
      const p = queue[i];
      this.progress.set(t(`Subiendo imagen ${i + 1} de ${queue.length}…`, `Uploading image ${i + 1} of ${queue.length}…`));
      try {
        const up = await firstValueFrom(this.admin.uploadImage(p.file));
        const saved = await firstValueFrom(this.admin.addImage(id, up));
        this.images.update((l) => [...l, saved]);
        this.removePending(p);
      } catch (e) {
        throw new Error(t(`El producto se guardó, pero falló la imagen "${p.file.name}": ${errorMessage(e, 'error de subida')}. Pulsa Guardar para reintentar.`, `The product was saved, but the image "${p.file.name}" failed: ${errorMessage(e, 'upload error')}. Press Save to retry.`));
      }
    }
  }

  private payload(): ProductInput {
    const v = this.form.getRawValue();
    const cat = (this.categories.value() ?? []).find((c) => String(c.id) === v.categoryId);
    const c = this.form.controls;
    const body: ProductInput = {
      name: v.name.trim(),
      description: v.description.trim(),
      price: Number(v.price),
      stock: Number(v.stock),
      categoryId: cat?.id ?? v.categoryId,
    };
    // El descuento que devuelve la API es el EFECTIVO ahora; solo se envía si el admin lo tocó
    // (o si es producto nuevo) para no borrar un descuento programado a futuro.
    if (!this.currentId() || c.discountPercent.dirty || c.discountStartsAt.dirty || c.discountEndsAt.dirty) {
      body.discountPercent = Number(v.discountPercent) || 0;
      body.discountStartsAt = v.discountStartsAt ? new Date(v.discountStartsAt).toISOString() : null;
      body.discountEndsAt = v.discountEndsAt ? new Date(v.discountEndsAt).toISOString() : null;
    }
    return body;
  }

  private fill(p: Product): void {
    this.form.patchValue({
      name: p.name,
      description: p.description,
      price: p.price,
      stock: p.stock,
      categoryId: String(p.category?.id ?? ''),
      discountPercent: p.discountPercent ?? 0,
      discountStartsAt: toLocalInput(p.discountStartsAt),
      discountEndsAt: toLocalInput(p.discountEndsAt),
    });
    this.images.set([...(p.images ?? [])].sort((a, b) => a.position - b.position));
  }
}
