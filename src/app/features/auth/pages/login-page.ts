import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { errorMessage } from '../../../core/api/api-client';
import { AuthService } from '../../../core/auth/auth.service';

/** Only allow in-app relative redirects. */
export function safeUrl(url: string | undefined | null): string {
  return url && url.startsWith('/') && !url.startsWith('//') ? url : '/';
}

@Component({
  selector: 'app-login-page',
  imports: [ReactiveFormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
      <h1 class="text-2xl font-bold tracking-tight">Entrar</h1>
      <form [formGroup]="form" (ngSubmit)="submit()" class="mt-5 space-y-4" novalidate>
        <div>
          <label for="email" class="mb-1 block text-sm font-medium">Correo electrónico</label>
          <input id="email" type="email" formControlName="email" autocomplete="email" class="w-full rounded-lg border border-zinc-300 px-3 py-2.5" [attr.aria-invalid]="invalid('email')" aria-describedby="email-err" />
          @if (invalid('email')) { <p id="email-err" class="mt-1 text-sm text-red-700">Introduce un correo válido.</p> }
        </div>
        <div>
          <label for="password" class="mb-1 block text-sm font-medium">Contraseña</label>
          <input id="password" type="password" formControlName="password" autocomplete="current-password" class="w-full rounded-lg border border-zinc-300 px-3 py-2.5" [attr.aria-invalid]="invalid('password')" aria-describedby="pw-err" />
          @if (invalid('password')) { <p id="pw-err" class="mt-1 text-sm text-red-700">Introduce tu contraseña.</p> }
        </div>
        @if (error()) { <p role="alert" class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{{ error() }}</p> }
        <button type="submit" [disabled]="loading()" class="w-full rounded-lg bg-amber-500 px-4 py-2.5 font-medium text-white hover:bg-amber-600 disabled:opacity-60">{{ loading() ? 'Entrando…' : 'Entrar' }}</button>
      </form>
      <p class="mt-4 text-center text-sm text-zinc-600">¿No tienes cuenta? <a routerLink="/register" [queryParams]="returnUrl() ? { returnUrl: returnUrl() } : null" class="font-medium text-amber-700 underline">Regístrate</a></p>
    </div>
  `,
})
export class LoginPage {
  readonly returnUrl = input<string>();

  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  protected invalid(name: 'email' | 'password'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  protected submit(): void {
    if (this.form.invalid) return this.form.markAllAsTouched();
    this.loading.set(true);
    this.error.set('');
    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => void this.router.navigateByUrl(safeUrl(this.returnUrl())),
      error: (e: unknown) => {
        this.error.set(errorMessage(e, 'No se pudo iniciar sesión.'));
        this.loading.set(false);
      },
    });
  }
}
