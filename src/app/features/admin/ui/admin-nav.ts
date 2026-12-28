import { t } from '../../../core/i18n/i18n';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'app-admin-nav',
  imports: [RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <nav class="mb-6 flex flex-wrap gap-1 text-sm font-medium" [attr.aria-label]="t('Administración', 'Administration')">
      @for (l of links; track l.path) {
        <a
          [routerLink]="l.path"
          routerLinkActive="bg-zinc-800 text-accent"
          ariaCurrentWhenActive="page"
          class="inline-flex min-h-11 items-center rounded-md px-4 py-2 hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover"
        >{{ l.label }}</a>
      }
    </nav>
  `,
})
export class AdminNav {
  protected readonly t = t;
  protected readonly links = [
    { path: '/admin/dashboard', get label() { return t('Panel', 'Dashboard'); } },
    { path: '/admin/orders', get label() { return t('Pedidos', 'Orders'); } },
    { path: '/admin/products', get label() { return t('Productos', 'Products'); } },
    { path: '/admin/categories', get label() { return t('Categorías', 'Categories'); } },
  ];
}
