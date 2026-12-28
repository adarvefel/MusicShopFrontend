import { t } from '../../core/i18n/i18n';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

@Component({
  selector: 'app-pagination',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (totalPages() > 1) {
      <nav [attr.aria-label]="t('Paginación', 'Pagination')" class="mt-8 flex items-center justify-center gap-3 text-sm">
        <button type="button" [disabled]="page() <= 1" (click)="go(page() - 1)" class="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 font-medium enabled:hover:bg-zinc-800 disabled:opacity-40">{{ t('Anterior', 'Previous') }}</button>
        <span aria-live="polite">{{ t('Página', 'Page') }} {{ page() }} {{ t('de', 'of') }} {{ totalPages() }}</span>
        <button type="button" [disabled]="page() >= totalPages()" (click)="go(page() + 1)" class="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 font-medium enabled:hover:bg-zinc-800 disabled:opacity-40">{{ t('Siguiente', 'Next') }}</button>
      </nav>
    }
  `,
})
export class Pagination {
  protected readonly t = t;
  readonly page = input.required<number>();
  readonly pageSize = input.required<number>();
  readonly total = input.required<number>();
  readonly pageChange = output<number>();

  protected readonly totalPages = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize())));

  protected go(p: number): void {
    if (p >= 1 && p <= this.totalPages()) this.pageChange.emit(p);
  }
}
