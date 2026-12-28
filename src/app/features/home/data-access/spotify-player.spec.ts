import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SpotifyApiService } from '../../../core/spotify/spotify-api.service';
import { SpotifyAuthService } from '../../../core/spotify/spotify-auth.service';
import { SpotifyPlayer } from './spotify-player';

describe('SpotifyPlayer', () => {
  let created = 0;
  const w = window as unknown as { Spotify?: unknown };

  beforeEach(() => {
    created = 0;
    w.Spotify = {
      Player: class {
        constructor() { created++; }
        connect() { return Promise.resolve(true); }
        disconnect() { /* noop */ }
        addListener() { return true; }
        removeListener() { return true; }
      },
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: SpotifyAuthService, useValue: { connected: signal(false), getValidToken: () => Promise.resolve('t') } },
        { provide: SpotifyApiService, useValue: { loadProfile: () => Promise.resolve({ product: 'premium' }), put: () => Promise.resolve() } },
      ],
    });
  });
  afterEach(() => { delete w.Spotify; });

  it('init no crea dos players', async () => {
    const sp = TestBed.inject(SpotifyPlayer);
    await Promise.all([sp.init(0.5), sp.init(0.5)]);
    await sp.init(0.5);
    expect(created).toBe(1);
  });

  it('tras destroy permite crear un player nuevo', async () => {
    const sp = TestBed.inject(SpotifyPlayer);
    await sp.init(0.5);
    sp.destroy();
    await sp.init(0.5);
    expect(created).toBe(2);
  });
});
