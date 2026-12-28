import { t } from '../../core/i18n/i18n';
import { Routes } from '@angular/router';

export const SPOTIFY_ROUTES: Routes = [
  {
    path: 'spotify/callback',
    title: () => t('Conectando Spotify · Riffo Music', 'Connecting Spotify · Riffo Music'),
    loadComponent: () => import('./pages/spotify-callback-page').then((m) => m.SpotifyCallbackPage),
  },
  {
    path: 'spotify',
    title: () => t('Tu música · Riffo Music', 'Your music · Riffo Music'),
    loadComponent: () => import('./pages/spotify-page').then((m) => m.SpotifyPage),
  },
];
