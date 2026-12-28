import { t } from '../../core/i18n/i18n';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-spinner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div role="status" class="flex items-center justify-center gap-3 py-16 text-zinc-400">
      <span aria-hidden="true" class="size-6 animate-spin rounded-full border-2 border-zinc-700 border-t-accent"></span>
      <span>{{ label() || t('Cargando…', 'Loading…') }}</span>
    </div>
  `,
})
export class Spinner {
  protected readonly t = t;
  readonly label = input('');
}
