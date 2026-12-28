import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

/**
 * Logo con "video text mask": el video (o, si no existe, un degradado animado) solo se ve dentro de las letras.
 * Truco: una capa oscura con texto blanco y mix-blend-mode: multiply sobre el video.
 * Para usar tu video, guárdalo como public/logo-video.mp4 (corto, en bucle, sin audio, < 1 MB).
 */
@Component({
  selector: 'app-video-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="logo relative inline-grid overflow-hidden rounded-md">
      <span class="fallback absolute inset-0" aria-hidden="true"></span>
      @if (hasVideo()) {
        <video
          class="absolute inset-0 size-full object-cover"
          src="/logo-video.mp4"
          autoplay
          muted
          loop
          playsinline
          preload="metadata"
          aria-hidden="true"
          tabindex="-1"
          (error)="hasVideo.set(false)"
        ></video>
      }
      <span aria-hidden="true" class="mask relative px-1 font-display text-xl font-extrabold leading-none tracking-tight sm:text-2xl">Riffo Music</span>
    </span>
  `,
  styles: `
    .logo { isolation: isolate; }
    .mask { background: #09090b; color: #fff; mix-blend-mode: multiply; padding-block: 0.15em; }
    .fallback {
      background: linear-gradient(110deg, #1db954, #22d3ee, #a855f7, #f472b6, #1db954);
      background-size: 300% 100%;
      animation: flow 6s linear infinite;
    }
    @keyframes flow { to { background-position: -300% 0; } }
    @media (prefers-reduced-motion: reduce) {
      .fallback { animation: none; }
    }
  `,
})
export class VideoLogo {
  protected readonly hasVideo = signal(true);
}
