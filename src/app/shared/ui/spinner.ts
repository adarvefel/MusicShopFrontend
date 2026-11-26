import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-spinner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div role="status" class="flex items-center justify-center gap-3 py-16 text-zinc-500">
      <span aria-hidden="true" class="size-6 animate-spin rounded-full border-2 border-zinc-300 border-t-amber-500"></span>
      <span>{{ label() }}</span>
    </div>
  `,
})
export class Spinner {
  readonly label = input('Cargando…');
}
