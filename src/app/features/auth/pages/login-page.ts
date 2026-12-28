import { t } from '../../../core/i18n/i18n';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { errorMessage } from '../../../core/api/api-client';
import { AuthService } from '../../../core/auth/auth.service';
import { AuthStatus, formProgress, navigateDelay, typingIntensity } from '../components/auth-visual.logic';

/** Only allow in-app relative redirects. */
export function safeUrl(url: string | undefined | null): string {
  return url && url.startsWith('/') && !url.startsWith('//') ? url : '/';
}

@Component({
  selector: 'app-login-form',
  imports: [ReactiveFormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="auth-stagger mx-auto w-full max-w-sm">
      <div class="mb-4 h-1 overflow-hidden rounded-full bg-zinc-800" role="progressbar" [attr.aria-label]="t('Progreso del formulario', 'Form progress')" [attr.aria-valuenow]="progress()" aria-valuemin="0" aria-valuemax="100">
        <div class="h-full rounded-full bg-accent transition-[width] duration-500" [style.width.%]="progress()"></div>
      </div>
      <h1 class="font-display text-3xl tracking-tight" style="--i:0">{{ t('Entrar', 'Log in') }}</h1>
      <p class="mt-1 text-sm text-zinc-300" style="--i:0">{{ t('Bienvenido de vuelta. Dale al play.', 'Welcome back. Press play.') }}</p>
      <form [formGroup]="form" (ngSubmit)="submit()" (input)="typed()" [class.auth-shake]="shake()" (animationend)="shake.set(false)" class="mt-6 space-y-4" novalidate>
        <div style="--i:1">
          <div class="auth-field">
            <input id="email" type="email" formControlName="email" autocomplete="email" placeholder=" " [attr.aria-invalid]="invalid('email')" [attr.aria-describedby]="invalid('email') ? 'email-err' : null" />
            <label for="email">{{ t('Correo electrónico', 'Email') }}</label>
            <span class="auth-line"></span>
          </div>
          @if (invalid('email')) { <p id="email-err" class="auth-msg mt-1 flex items-center gap-1 text-sm text-red-300"><span aria-hidden="true">!</span>{{ t('Introduce un correo válido.', 'Enter a valid email.') }}</p> }
          @else if (valid('email')) { <p class="auth-msg mt-1 flex items-center gap-1 text-sm text-accent"><span aria-hidden="true">✓</span>{{ t('Correcto', 'Looks good') }}</p> }
        </div>
        <div style="--i:2">
          <div class="auth-field">
            <input id="password" [type]="showPw() ? 'text' : 'password'" formControlName="password" autocomplete="current-password" placeholder=" " [attr.aria-invalid]="invalid('password')" [attr.aria-describedby]="invalid('password') ? 'pw-err' : null" />
            <label for="password">{{ t('Contraseña', 'Password') }}</label>
            <span class="auth-line"></span>
            <button type="button" class="auth-toggle absolute right-2 top-3 rounded px-1 text-sm text-zinc-300 focus-visible:outline-2 focus-visible:outline-accent" [attr.aria-pressed]="showPw()" [attr.aria-label]="showPw() ? t('Ocultar contraseña', 'Hide password') : t('Mostrar contraseña', 'Show password')" (click)="showPw.set(!showPw())">{{ showPw() ? t('Ocultar', 'Hide') : t('Ver', 'Show') }}</button>
          </div>
          @if (invalid('password')) { <p id="pw-err" class="auth-msg mt-1 flex items-center gap-1 text-sm text-red-300"><span aria-hidden="true">!</span>{{ t('Introduce tu contraseña.', 'Enter your password.') }}</p> }
        </div>
        @if (error()) { <p role="alert" class="auth-msg rounded-lg bg-red-950 px-3 py-2 text-sm text-red-200">{{ error() }}</p> }
        <button type="submit" [disabled]="loading() || success()" [class.auth-btn-ok]="success()" [class.opacity-70]="loading()" class="auth-btn flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 font-semibold text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white" style="--i:3">
          <span class="auth-btn-bg" aria-hidden="true"></span>
          <span class="auth-btn-dot" aria-hidden="true">✓</span>
          <span class="auth-btn-label flex items-center gap-2" aria-live="polite">
            @if (success()) { {{ t('¡Listo!', 'Done!') }} }
            @else if (loading()) { <span class="auth-spin inline-block h-4 w-4 rounded-full border-2 border-black border-t-transparent" aria-hidden="true"></span> {{ t('Entrando…', 'Logging in…') }} }
            @else { {{ t('Entrar', 'Log in') }} }
          </span>
        </button>
      </form>
      <p class="mt-4 text-center text-sm text-zinc-300" style="--i:4">{{ t('¿Sin disco todavía?', 'No record yet?') }} <a routerLink="/register" [queryParams]="returnUrl() ? { returnUrl: returnUrl() } : null" class="font-medium text-accent underline focus-visible:outline-2 focus-visible:outline-accent">{{ t('Saca el tuyo →', 'Get yours →') }}</a></p>
    </div>
  `,
})
export class LoginForm {
  protected readonly t = t;
  readonly returnUrl = input<string>();
  readonly statusChange = output<AuthStatus>();

  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly loading = signal(false);
  protected readonly success = signal(false);
  protected readonly shake = signal(false);
  protected readonly showPw = signal(false);
  protected readonly error = signal('');
  protected readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  private readonly values = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  protected readonly progress = computed(() => {
    this.values();
    return formProgress([this.form.controls.email.valid, this.form.controls.password.valid]);
  });
  protected readonly intensity = computed(() => {
    const v = this.values();
    return typingIntensity((v.email ?? '').length + (v.password ?? '').length, this.progress());
  });

  constructor() {
    effect(() => this.statusChange.emit(this.status()));
  }

  protected readonly pulse = signal(0);
  protected readonly status = computed<AuthStatus>(() => (this.success() ? 'success' : this.error() ? 'error' : 'idle'));

  /** Un admin sin returnUrl aterriza en su panel; el resto, en la tienda. */
  private destination(): string {
    const back = this.returnUrl();
    if (back) return safeUrl(back);
    return this.auth.isAdmin() ? '/admin/dashboard' : '/';
  }

  protected typed(): void {
    if (this.error()) this.error.set('');
    this.pulse.update((n) => n + 1);
  }

  protected invalid(name: 'email' | 'password'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  protected valid(name: 'email' | 'password'): boolean {
    const c = this.form.controls[name];
    return c.valid && c.dirty;
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.shake.set(true);
      return;
    }
    this.loading.set(true);
    this.error.set('');
    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => {
        this.success.set(true);
        setTimeout(() => void this.router.navigateByUrl(this.destination()), navigateDelay(matchMedia('(prefers-reduced-motion: reduce)').matches));
      },
      error: (e: unknown) => {
        this.error.set(errorMessage(e, t('No se pudo iniciar sesión.', 'Couldn’t log in.')));
        this.loading.set(false);
        this.shake.set(true);
      },
    });
  }
}
