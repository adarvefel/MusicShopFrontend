import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { AuthAlbum } from '../components/auth-album';
import { AuthStatus } from '../components/auth-visual.logic';
import { LoginForm } from './login-page';
import { RegisterForm } from './register-page';

/**
 * Una sola página para /login y /register: Angular reutiliza la instancia al cambiar de ruta,
 * así la funda se queda y el vinilo entra o sale con una única transición continua.
 */
@Component({
  selector: 'app-auth-page',
  imports: [AuthAlbum, LoginForm, RegisterForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-auth-album [mode]="mode() === 'register' ? 'register' : 'login'" [status]="status()">
      <app-login-form login [returnUrl]="returnUrl()" (statusChange)="setStatus('login', $event)" />
      <app-register-form register [returnUrl]="returnUrl()" (statusChange)="setStatus('register', $event)" />
    </app-auth-album>
  `,
})
export class AuthPage {
  /** Parámetro de ruta (login | register) vía withComponentInputBinding. */
  readonly mode = input<string>('login');
  readonly returnUrl = input<string>();

  protected readonly status = signal<AuthStatus>('idle');

  protected setStatus(from: 'login' | 'register', s: AuthStatus): void {
    if (from === this.mode() || s === 'idle') this.status.set(s);
  }
}
