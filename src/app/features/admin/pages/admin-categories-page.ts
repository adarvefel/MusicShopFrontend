import { t } from '../../../core/i18n/i18n';
import { ChangeDetectionStrategy, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { errorMessage } from '../../../core/api/api-client';
import { Spinner } from '../../../shared/ui/spinner';
import { StateMessage } from '../../../shared/ui/state-message';
import { CategoryObject } from '../../catalog/components/category-object';
import { CATEGORY_ICONS, categoryStyle } from '../../catalog/category-style';
import { CatalogService } from '../../catalog/data-access/catalog.service';
import { Category } from '../../catalog/models/catalog.models';
import { AdminService } from '../data-access/admin.service';
import { AdminNav } from '../ui/admin-nav';

@Component({
  selector: 'app-admin-categories-page',
  imports: [AdminNav, CategoryObject, Spinner, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-nav />
    <h1 class="mb-6 text-2xl font-bold tracking-tight">{{ t('Categorías', 'Categories') }}</h1>

    <div class="grid items-start gap-6 lg:grid-cols-[1fr_24rem]">
      <section [attr.aria-label]="t('Categorías existentes', 'Existing categories')">
        @if (categories.isLoading() && !categories.hasValue()) {
          <app-spinner [label]="t('Cargando categorías…', 'Loading categories…')" />
        } @else if (categories.error()) {
          <app-state-message kind="error" [title]="t('No se pudieron cargar las categorías', 'Couldn’t load the categories')" [actionLabel]="t('Reintentar', 'Retry')" (action)="categories.reload()" />
        } @else {
          <ul class="divide-y divide-zinc-800 rounded-2xl border border-zinc-800">
            @for (c of categories.value(); track c.id) {
              <li class="flex flex-wrap items-center gap-3 p-3">
                <app-category-object class="w-12" [icon]="look(c).icon" [style.--tone]="look(c).color" />
                <span class="min-w-0 flex-1 truncate font-semibold">{{ c.name }}</span>
                <button type="button" (click)="edit(c)" [attr.aria-label]="t('Editar ', 'Edit ') + c.name" class="min-h-11 rounded-full border border-zinc-500 px-4 text-sm hover:border-accent">{{ t('Editar', 'Edit') }}</button>
                <button type="button" (click)="remove(c)" [disabled]="busy()" [attr.aria-label]="t('Borrar ', 'Delete ') + c.name" class="min-h-11 rounded-full border border-zinc-500 px-4 text-sm text-red-300 hover:border-red-400">{{ t('Borrar', 'Delete') }}</button>
              </li>
            } @empty {
              <li class="p-4 text-zinc-400">{{ t('Todavía no hay categorías.', 'No categories yet.') }}</li>
            }
          </ul>
        }
      </section>

      <form class="space-y-4 rounded-2xl border border-zinc-800 p-4" (submit)="save($event)" aria-labelledby="form-title">
        <h2 id="form-title" class="font-display text-xl">{{ editingId() ? t('Editar categoría', 'Edit category') : t('Nueva categoría', 'New category') }}</h2>
        <div>
          <label for="cat-name" class="mb-1 block text-sm text-zinc-300">{{ t('Nombre', 'Name') }}</label>
          <input #nameInput id="cat-name" type="text" required maxlength="100" autocomplete="off" [value]="name()" (input)="name.set(nameInput.value)"
            class="w-full rounded-lg border border-zinc-500 bg-zinc-900 px-3 py-2.5 outline-none focus:border-accent" />
        </div>
        <fieldset>
          <legend class="mb-2 text-sm text-zinc-300">{{ t('Objeto que sale de la funda', 'Object that slides out of the sleeve') }}</legend>
          <div class="grid grid-cols-3 gap-2 sm:grid-cols-4">
            @for (i of icons; track i.id) {
              <label class="flex cursor-pointer flex-col items-center gap-1 rounded-xl border border-zinc-600 p-2 text-xs has-checked:border-accent has-checked:bg-zinc-800 has-focus-visible:outline-2 has-focus-visible:outline-accent-hover">
                <input type="radio" name="icon" class="sr-only" [value]="i.id" [checked]="icon() === i.id" (change)="icon.set(i.id)" />
                <app-category-object class="w-14" [icon]="i.id" [style.--tone]="color()" />
                {{ i.label }}
              </label>
            }
          </div>
        </fieldset>
        <div class="rounded-xl border border-dashed border-zinc-600 p-3">
          <label for="cat-file" class="mb-1 block text-sm text-zinc-300">{{ t('O sube tu propio dibujo', 'Or upload your own drawing') }}</label>
          <input id="cat-file" type="file" accept="image/png,image/webp" (change)="upload($event)" [disabled]="busy()" aria-describedby="cat-file-help"
            class="w-full text-sm file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-full file:border-0 file:bg-zinc-800 file:px-4 file:text-zinc-100" />
          <p id="cat-file-help" class="mt-1 text-xs text-zinc-400">{{ t('PNG o WEBP con fondo transparente, máx. 5 MB. Pon lo reconocible arriba: es lo que asoma.', 'PNG or WEBP with a transparent background, max 5 MB. Put the recognizable part on top: it is what peeks out.') }}</p>
          @if (isCustom()) {
            <app-category-object class="mx-auto mt-2 w-24" [icon]="icon()" />
          }
        </div>
        <div class="flex items-center gap-3">
          <label for="cat-color" class="text-sm text-zinc-300">Color</label>
          <input #colorInput id="cat-color" type="color" [value]="color()" (input)="color.set(colorInput.value)" class="h-11 w-16 cursor-pointer rounded-lg border border-zinc-500" />
        </div>
        <div class="rounded-xl border border-dashed border-zinc-600 p-3">
          <label for="cat-photo" class="mb-1 block text-sm text-zinc-300">{{ t('Foto de fondo de la tarjeta (inicio)', 'Card background photo (home)') }}</label>
          <input id="cat-photo" type="file" accept="image/jpeg,image/png,image/webp,image/avif" (change)="uploadPhoto($event)" [disabled]="busy()" aria-describedby="cat-photo-help"
            class="w-full text-sm file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-full file:border-0 file:bg-zinc-800 file:px-4 file:text-zinc-100" />
          <p id="cat-photo-help" class="mt-1 text-xs text-zinc-400">{{ t('JPG, PNG, WEBP o AVIF, máx. 5 MB. Vacío = se adivina una foto por el nombre de la categoría.', 'JPG, PNG, WEBP or AVIF, max 5 MB. Empty = a photo is guessed from the category name.') }}</p>
          @if (photoUrl()) {
            <div class="mt-2 flex items-center gap-2">
              <img [src]="photoUrl()" alt="" class="h-16 w-24 rounded-lg object-cover" />
              <button type="button" (click)="photoUrl.set('')" class="min-h-11 rounded-full border border-zinc-500 px-4 text-sm hover:border-accent">{{ t('Quitar foto', 'Remove photo') }}</button>
            </div>
          }
        </div>
        @if (error()) { <p role="alert" class="rounded-lg bg-red-950 px-3 py-2 text-sm text-red-200">{{ error() }}</p> }
        <p role="status" class="text-sm text-accent">{{ message() }}</p>
        <div class="flex flex-wrap gap-2">
          <button type="submit" [disabled]="busy()" class="min-h-11 rounded-full bg-accent px-6 text-sm font-semibold text-black hover:bg-accent-hover disabled:opacity-60">{{ editingId() ? t('Guardar cambios', 'Save changes') : t('Crear categoría', 'Create category') }}</button>
          @if (editingId()) {
            <button type="button" (click)="reset()" class="min-h-11 rounded-full border border-zinc-500 px-6 text-sm">{{ t('Cancelar', 'Cancel') }}</button>
          }
        </div>
      </form>
    </div>
  `,
})
export class AdminCategoriesPage {
  protected readonly t = t;
  private readonly catalog = inject(CatalogService);
  private readonly admin = inject(AdminService);
  private readonly nameInput = viewChild.required<ElementRef<HTMLInputElement>>('nameInput');

  protected readonly categories = rxResource({ stream: () => this.catalog.getCategories() });
  protected readonly icons = CATEGORY_ICONS;
  protected readonly look = categoryStyle;
  protected readonly editingId = signal<Category['id'] | undefined>(undefined);
  protected readonly name = signal('');
  protected readonly icon = signal('vinyl');
  protected readonly color = signal(categoryStyle().color);
  protected readonly photoUrl = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly message = signal('');

  protected readonly isCustom = () => /^https?:/.test(this.icon());

  /** Sube la imagen al elegirla; la categoría se guarda después con el botón. */
  protected upload(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const invalid = this.admin.validateImage(file) ?? (['image/png', 'image/webp'].includes(file.type) ? null : t('Usa PNG o WEBP.', 'Use PNG or WEBP.'));
    if (invalid) {
      this.error.set(invalid);
      return;
    }
    this.start();
    this.admin.uploadImage(file).subscribe({
      next: ({ url }) => {
        this.icon.set(url);
        this.busy.set(false);
        this.message.set(t('Dibujo subido. Guarda la categoría para aplicarlo.', 'Drawing uploaded. Save the category to apply it.'));
      },
      error: (e: unknown) => this.fail(e, t('No se pudo subir la imagen.', 'Couldn’t upload the image.')),
    });
  }

  /** Sube la foto de fondo de la tarjeta; se guarda después con el botón de la categoría. */
  protected uploadPhoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const invalid = this.admin.validateImage(file);
    if (invalid) {
      this.error.set(invalid);
      return;
    }
    this.start();
    this.admin.uploadImage(file).subscribe({
      next: ({ url }) => {
        this.photoUrl.set(url);
        this.busy.set(false);
        this.message.set(t('Foto subida. Guarda la categoría para aplicarla.', 'Photo uploaded. Save the category to apply it.'));
      },
      error: (e: unknown) => this.fail(e, t('No se pudo subir la foto.', 'Couldn’t upload the photo.')),
    });
  }

  protected edit(c: Category): void {
    this.editingId.set(c.id);
    this.name.set(c.name);
    this.icon.set(categoryStyle(c).icon);
    this.color.set(categoryStyle(c).color);
    this.photoUrl.set(c.photoUrl ?? '');
    this.error.set('');
    this.message.set('');
    this.nameInput().nativeElement.focus();
  }

  protected reset(): void {
    this.editingId.set(undefined);
    this.name.set('');
    this.icon.set('vinyl');
    this.color.set(categoryStyle().color);
    this.photoUrl.set('');
    this.error.set('');
  }

  protected save(event: Event): void {
    event.preventDefault();
    const name = this.name().trim();
    if (!name) {
      this.error.set(t('Escribe un nombre.', 'Enter a name.'));
      this.nameInput().nativeElement.focus();
      return;
    }
    const id = this.editingId();
    this.start();
    this.admin.saveCategory({ name, icon: this.icon(), color: this.color(), photoUrl: this.photoUrl() }, id).subscribe({
      next: () => {
        this.reset();
        this.done(id ? t(`“${name}” actualizada.`, `“${name}” updated.`) : t(`“${name}” creada.`, `“${name}” created.`));
      },
      error: (e: unknown) => this.fail(e, t('No se pudo guardar. ¿Ya existe una categoría con ese nombre?', 'Couldn’t save. Does a category with that name already exist?')),
    });
  }

  protected remove(c: Category): void {
    if (!confirm(t(`¿Borrar la categoría “${c.name}”?`, `Delete the category “${c.name}”?`))) return;
    this.start();
    this.admin.deleteCategory(c.id).subscribe({
      next: () => {
        if (this.editingId() === c.id) this.reset();
        this.done(t(`“${c.name}” borrada.`, `“${c.name}” deleted.`));
      },
      error: (e: unknown) => this.fail(e, t('No se pudo borrar. Si tiene productos, muévelos antes a otra categoría.', 'Couldn’t delete. If it has products, move them to another category first.')),
    });
  }

  private start(): void {
    this.busy.set(true);
    this.error.set('');
    this.message.set('');
  }
  private done(message: string): void {
    this.busy.set(false);
    this.message.set(message);
    this.categories.reload();
  }
  private fail(e: unknown, fallback: string): void {
    this.busy.set(false);
    this.error.set(errorMessage(e, fallback));
  }
}
