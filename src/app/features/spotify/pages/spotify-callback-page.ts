import { t } from '../../../core/i18n/i18n';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { SpotifyAuthService } from '../../../core/spotify/spotify-auth.service';
import { Spinner } from '../../../shared/ui/spinner';

@Component({
  selector: 'app-spotify-callback-page',
  imports: [RouterLink, Spinner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto max-w-md py-16 text-center">
      @if (error(); as msg) {
        <div role="alert" class="rounded-2xl border border-red-900 bg-red-950 p-8">
          <h1 class="text-lg font-semibold text-red-200">{{ t('No se pudo conectar con Spotify', 'Couldn’t connect to Spotify') }}</h1>
          <p class="mt-2 text-sm text-red-300">{{ msg }}</p>
          <a routerLink="/spotify" class="mt-5 inline-block rounded-lg bg-accent px-4 py-2 text-sm font-medium text-black hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover">{{ t('Volver a intentarlo', 'Try again') }}</a>
        </div>
      } @else {
        <app-spinner [label]="t('Conectando con Spotify…', 'Connecting to Spotify…')" />
      }
    </section>
  `,
})
export class SpotifyCallbackPage implements OnInit {
  protected readonly t = t;
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(SpotifyAuthService);
  protected readonly error = signal<string | null>(null);

  async ngOnInit(): Promise<void> {
    const q = this.route.snapshot.queryParamMap;
    try {
      await this.auth.handleCallback({ code: q.get('code'), state: q.get('state'), error: q.get('error') });
      await this.router.navigate(['/spotify'], { replaceUrl: true });
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : t('Error desconocido.', 'Unknown error.'));
      // Limpia ?code&state de la URL.
      await this.router.navigate([], { replaceUrl: true, queryParams: {} });
    }
  }
}
