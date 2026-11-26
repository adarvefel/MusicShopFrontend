import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

@Component({
  selector: 'app-pagination',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (totalPages() > 1) {
      <nav aria-label="Paginación" class="mt-8 flex items-center justify-center gap-3 text-sm">
        <button type="button" [disabled]="page() <= 1" (click)="go(page() - 1)" class="rounded-lg border border-zinc-300 bg-white px-3 py-2 font-medium enabled:hover:bg-zinc-100 disabled:opacity-40">Anterior</button>
        <span aria-live="polite">Página {{ page() }} de {{ totalPages() }}</span>
        <button type="button" [disabled]="page() >= totalPages()" (click)="go(page() + 1)" class="rounded-lg border border-zinc-300 bg-white px-3 py-2 font-medium enabled:hover:bg-zinc-100 disabled:opacity-40">Siguiente</button>
      </nav>
    }
  `,
})
export class Pagination {
  readonly page = input.required<number>();
  readonly pageSize = input.required<number>();
  readonly total = input.required<number>();
  readonly pageChange = output<number>();

  protected readonly totalPages = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize())));

  protected go(p: number): void {
    if (p >= 1 && p <= this.totalPages()) this.pageChange.emit(p);
  }
}
