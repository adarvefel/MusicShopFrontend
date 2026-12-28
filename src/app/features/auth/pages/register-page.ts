import { t } from '../../../core/i18n/i18n';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { errorMessage } from '../../../core/api/api-client';
import { AuthService } from '../../../core/auth/auth.service';
import { AuthStatus, formProgress, navigateDelay, typingIntensity } from '../components/auth-visual.logic';
import { safeUrl } from './login-page';

type Field = 'name' | 'email' | 'password' | 'confirm';

function matchPasswords(g: AbstractControl): ValidationErrors | null {
  return g.get('password')?.value === g.get('confirm')?.value ? null : { mismatch: true };
}

@Component({
  selector: 'app-register-form',
  imports: [ReactiveFormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="auth-stagger mx-auto w-full max-w-sm">
      <div class="mb-4 h-1 overflow-hidden rounded-full bg-zinc-800" role="progressbar" [attr.aria-label]="t('Progreso del formulario', 'Form progress')" [attr.aria-valuenow]="progress()" aria-valuemin="0" aria-valuemax="100">
        <div class="h-full rounded-full bg-accent transition-[width] duration-500" [style.width.%]="progress()"></div>
      </div>
      <h1 class="font-display text-3xl tracking-tight" style="--i:0">{{ t('Crear cuenta', 'Create account') }}</h1>
      <p class="mt-1 text-sm text-zinc-300" style="--i:0">{{ t('Únete y empieza tu colección.', 'Join and start your collection.') }}</p>
      <form [formGroup]="form" (ngSubmit)="submit()" (input)="typed()" [class.auth-shake]="shake()" (animationend)="shake.set(false)" class="mt-6 space-y-4" novalidate>
        <div style="--i:1">
          <div class="auth-field">
            <input id="name" type="text" formControlName="name" autocomplete="name" placeholder=" " [attr.aria-invalid]="invalid('name')" [attr.aria-describedby]="invalid('name') ? 'name-err' : null" />
            <label for="name">{{ t('Nombre', 'Name') }}</label>
            <span class="auth-line"></span>
          </div>
          @if (invalid('name')) { <p id="name-err" class="auth-msg mt-1 flex items-center gap-1 text-sm text-red-300"><span aria-hidden="true">!</span>{{ t('Introduce tu nombre.', 'Enter your name.') }}</p> }
          @else if (valid('name')) { <p class="auth-msg mt-1 flex items-center gap-1 text-sm text-accent"><span aria-hidden="true">✓</span>{{ t('Correcto', 'Looks good') }}</p> }
        </div>
        <div style="--i:2">
          <div class="auth-field">
            <input id="email" type="email" formControlName="email" autocomplete="email" placeholder=" " [attr.aria-invalid]="invalid('email')" [attr.aria-describedby]="invalid('email') ? 'email-err' : null" />
            <label for="email">{{ t('Correo electrónico', 'Email') }}</label>
            <span class="auth-line"></span>
          </div>
          @if (invalid('email')) { <p id="email-err" class="auth-msg mt-1 flex items-center gap-1 text-sm text-red-300"><span aria-hidden="true">!</span>{{ t('Introduce un correo válido.', 'Enter a valid email.') }}</p> }
          @else if (valid('email')) { <p class="auth-msg mt-1 flex items-center gap-1 text-sm text-accent"><span aria-hidden="true">✓</span>{{ t('Correcto', 'Looks good') }}</p> }
        </div>
        <div style="--i:3">
          <div class="auth-field">
            <input id="password" [type]="showPw() ? 'text' : 'password'" formControlName="password" autocomplete="new-password" placeholder=" " [attr.aria-invalid]="invalid('password')" [attr.aria-describedby]="invalid('password') ? 'pw-err' : null" />
            <label for="password">{{ t('Contraseña', 'Password') }}</label>
            <span class="auth-line"></span>
            <button type="button" class="auth-toggle absolute right-2 top-3 rounded px-1 text-sm text-zinc-300 focus-visible:outline-2 focus-visible:outline-accent" [attr.aria-pressed]="showPw()" [attr.aria-label]="showPw() ? t('Ocultar contraseña', 'Hide password') : t('Mostrar contraseña', 'Show password')" (click)="showPw.set(!showPw())">{{ showPw() ? t('Ocultar', 'Hide') : t('Ver', 'Show') }}</button>
          </div>
          @if (invalid('password')) { <p id="pw-err" class="auth-msg mt-1 flex items-center gap-1 text-sm text-red-300"><span aria-hidden="true">!</span>{{ t('Mínimo 8 caracteres.', 'At least 8 characters.') }}</p> }
          <div class="mt-2" aria-live="polite">
            <div class="flex gap-1" aria-hidden="true">
              @for (s of [1, 2, 3, 4]; track s) {
                <span class="h-1 flex-1 overflow-hidden rounded bg-zinc-700"><span class="auth-seg block h-full" [class.on]="strength() >= s" [class.bg-red-400]="strength() <= 1" [class.bg-yellow-400]="strength() === 2 || strength() === 3" [class.bg-accent]="strength() === 4"></span></span>
              }
            </div>
            <p class="mt-1 text-xs text-zinc-300">{{ t('Fortaleza:', 'Strength:') }} {{ strengthLabel() }}</p>
          </div>
        </div>
        <div style="--i:4">
          <div class="auth-field">
            <input id="confirm" [type]="showPw() ? 'text' : 'password'" formControlName="confirm" autocomplete="new-password" placeholder=" " [attr.aria-invalid]="invalid('confirm')" [attr.aria-describedby]="invalid('confirm') ? 'confirm-err' : null" />
            <label for="confirm">{{ t('Repite la contraseña', 'Repeat password') }}</label>
            <span class="auth-line"></span>
          </div>
          @if (invalid('confirm')) { <p id="confirm-err" class="auth-msg mt-1 flex items-center gap-1 text-sm text-red-300"><span aria-hidden="true">!</span>{{ t('Las contraseñas no coinciden.', 'Passwords don’t match.') }}</p> }
          @else if (valid('confirm')) { <p class="auth-msg mt-1 flex items-center gap-1 text-sm text-accent"><span aria-hidden="true">✓</span>{{ t('Coinciden', 'They match') }}</p> }
        </div>
        @if (error()) { <p role="alert" class="auth-msg rounded-lg bg-red-950 px-3 py-2 text-sm text-red-200">{{ error() }}</p> }
        <button type="submit" [disabled]="loading() || success()" [class.auth-btn-ok]="success()" [class.opacity-70]="loading()" class="auth-btn flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 font-semibold text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white" style="--i:5">
          <span class="auth-btn-bg" aria-hidden="true"></span>
          <span class="auth-btn-dot" aria-hidden="true">✓</span>
          <span class="auth-btn-label flex items-center gap-2" aria-live="polite">
            @if (success()) { {{ t('¡Listo!', 'Done!') }} }
            @else if (loading()) { <span class="auth-spin inline-block h-4 w-4 rounded-full border-2 border-black border-t-transparent" aria-hidden="true"></span> {{ t('Creando…', 'Creating…') }} }
            @else { {{ t('Crear cuenta', 'Create account') }} }
          </span>
        </button>
      </form>
      <p class="mt-4 text-center text-sm text-zinc-300" style="--i:6">{{ t('¿Ya tienes cuenta?', 'Already have an account?') }} <a routerLink="/login" class="font-medium text-accent underline focus-visible:outline-2 focus-visible:outline-accent">{{ t('Entrar', 'Log in') }}</a></p>
    </div>
  `,
})
export class RegisterForm {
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
  protected readonly form = this.fb.group(
    {
      name: ['', [Validators.required]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirm: ['', [Validators.required]],
    },
    { validators: [matchPasswords] },
  );

  private readonly pw = toSignal(this.form.controls.password.valueChanges, { initialValue: '' });
  protected readonly strength = computed(() => {
    const p = this.pw();
    if (!p) return 0;
    let s = 0;
    if (p.length >= 8) s++;
    if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
    if (/\d/.test(p)) s++;
    if (/[^A-Za-z0-9]/.test(p) || p.length >= 12) s++;
    return Math.max(s, 1);
  });
  private readonly values = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  protected readonly progress = computed(() => {
    this.values();
    const c = this.form.controls;
    return formProgress([c.name.valid, c.email.valid, c.password.valid, c.confirm.valid && !this.form.hasError('mismatch')]);
  });
  protected readonly intensity = computed(() => {
    const v = this.values();
    return typingIntensity((v.name ?? '').length + (v.email ?? '').length + (v.password ?? '').length + (v.confirm ?? '').length, this.progress());
  });

  constructor() {
    effect(() => this.statusChange.emit(this.status()));
  }

  protected readonly pulse = signal(0);
  protected readonly status = computed<AuthStatus>(() => (this.success() ? 'success' : this.error() ? 'error' : 'idle'));

  protected typed(): void {
    if (this.error()) this.error.set('');
    this.pulse.update((n) => n + 1);
  }

  protected readonly strengthLabel = computed(() => ['—', t('débil', 'weak'), t('regular', 'fair'), t('buena', 'good'), t('fuerte', 'strong')][this.strength()]);

  private mismatch(name: Field): boolean {
    return name === 'confirm' && this.form.hasError('mismatch');
  }

  protected invalid(name: Field): boolean {
    const c = this.form.controls[name];
    return (c.invalid || this.mismatch(name)) && (c.touched || c.dirty);
  }

  protected valid(name: Field): boolean {
    const c = this.form.controls[name];
    return c.valid && c.dirty && !this.mismatch(name);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.shake.set(true);
      return;
    }
    const { name, email, password } = this.form.getRawValue();
    this.loading.set(true);
    this.error.set('');
    this.auth.register({ name, email, password }).subscribe({
      next: () => {
        this.success.set(true);
        setTimeout(() => void this.router.navigateByUrl(safeUrl(this.returnUrl())), navigateDelay(matchMedia('(prefers-reduced-motion: reduce)').matches));
      },
      error: (e: unknown) => {
        this.error.set(errorMessage(e, t('No se pudo crear la cuenta.', 'Couldn’t create the account.')));
        this.loading.set(false);
        this.shake.set(true);
      },
    });
  }
}
