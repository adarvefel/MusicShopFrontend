import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** Empty / error block. Error variant is announced to screen readers. */
@Component({
  selector: 'app-state-message',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      [attr.role]="kind() === 'error' ? 'alert' : 'status'"
      class="mx-auto my-8 max-w-md rounded-2xl border p-8 text-center"
      [class]="kind() === 'error' ? 'border-red-900 bg-red-950' : 'border-zinc-700 bg-zinc-900'"
    >
      <h2 class="text-lg font-semibold" [class]="kind() === 'error' ? 'text-red-200' : 'text-zinc-100'">{{ title() }}</h2>
      @if (message()) {
        <p class="mt-2 text-sm" [class]="kind() === 'error' ? 'text-red-300' : 'text-zinc-300'">{{ message() }}</p>
      }
      @if (actionLabel()) {
        <button type="button" (click)="action.emit()" class="mt-5 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-black hover:bg-accent-hover">{{ actionLabel() }}</button>
      }
      <ng-content />
    </div>
  `,
})
export class StateMessage {
  readonly kind = input<'empty' | 'error'>('empty');
  readonly title = input.required<string>();
  readonly message = input<string>();
  readonly actionLabel = input<string>();
  readonly action = output<void>();
}
