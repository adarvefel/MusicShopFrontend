import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ImagePipe } from '../../../shared/pipes/image.pipe';

/**
 * Dibujo decorativo de una categoría. Lo reconocible va arriba, porque en las tarjetas
 * solo asoma la parte superior. Usa --tone como color; sin icono conocido se muestra un vinilo.
 */
@Component({
  selector: 'app-category-object',
  imports: [ImagePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block aspect-square', 'aria-hidden': 'true' },
  template: `
    @if (custom()) {
      <img [src]="icon() | img" alt="" class="size-full object-contain object-top" />
    } @else {
    <svg viewBox="0 0 200 200" class="size-full overflow-visible">
      @switch (icon()) {
        @case ('guitar') {
          <path d="M86 6q14-8 28 0l-4 34H90Z" fill="var(--tone)" />
          <g fill="#e4e4e7"><circle cx="78" cy="12" r="5" /><circle cx="78" cy="27" r="5" /><circle cx="122" cy="12" r="5" /><circle cx="122" cy="27" r="5" /></g>
          <rect x="91" y="38" width="18" height="80" fill="#78350f" />
          <path d="M91 50h18M91 64h18M91 78h18M91 92h18" stroke="#d4d4d8" stroke-width="1.5" />
          <path d="M70 92c-28 4-30 34-14 46-30 18-14 58 44 58s74-40 44-58c16-12 14-42-14-46-16-2-14 14-30 14s-14-16-30-14Z" fill="var(--tone)" />
          <circle cx="100" cy="138" r="14" fill="#18181b" />
          <path d="M96 20v146M100 20v146M104 20v146" stroke="#fafafa" stroke-width="0.8" />
        }
        @case ('drum') {
          <path d="M30 4l98 62M170 4L72 66" stroke="#d6a76c" stroke-width="7" stroke-linecap="round" />
          <circle cx="30" cy="4" r="7" fill="#fde7c3" /><circle cx="170" cy="4" r="7" fill="#fde7c3" />
          <path d="M30 70v78c0 36 140 36 140 0V70Z" fill="var(--tone)" />
          <ellipse cx="100" cy="70" rx="70" ry="26" fill="#f4f4f5" stroke="#a1a1aa" stroke-width="6" />
          <path d="M42 90v62M71 98v74M100 100v75M129 98v74M158 90v62" stroke="#e4e4e7" stroke-width="3" />
        }
        @case ('keyboard') {
          <rect x="4" y="12" width="192" height="130" rx="12" fill="#27272a" stroke="var(--tone)" stroke-width="5" />
          <rect x="16" y="24" width="168" height="78" fill="#fafafa" />
          <path d="M40 24v78M64 24v78M88 24v78M112 24v78M136 24v78M160 24v78" stroke="#27272a" stroke-width="2" />
          <g fill="#09090b"><path d="M32 24h16v46H32zM56 24h16v46H56zM104 24h16v46h-16zM128 24h16v46h-16zM152 24h16v46h-16z" /></g>
          <g fill="var(--tone)"><circle cx="32" cy="122" r="7" /><circle cx="56" cy="122" r="7" /><rect x="120" y="117" width="62" height="10" rx="5" /></g>
        }
        @case ('headphones') {
          <path d="M28 124V90a72 72 0 0 1 144 0v34" fill="none" stroke="var(--tone)" stroke-width="16" stroke-linecap="round" />
          <path d="M48 62a62 62 0 0 1 104 0" fill="none" stroke="#e4e4e7" stroke-width="4" stroke-linecap="round" />
          <g fill="#3f3f46" stroke="var(--tone)" stroke-width="5"><rect x="12" y="104" width="46" height="72" rx="20" /><rect x="142" y="104" width="46" height="72" rx="20" /></g>
        }
        @case ('mic') {
          <rect x="62" y="6" width="76" height="104" rx="38" fill="#d4d4d8" />
          <path d="M66 38h68M62 58h76M66 80h68M84 12v90M100 8v100M116 12v90" stroke="#52525b" stroke-width="3" />
          <rect x="68" y="104" width="64" height="16" rx="6" fill="var(--tone)" />
          <path d="M76 120h48l-12 76H88Z" fill="#3f3f46" stroke="var(--tone)" stroke-width="4" />
        }
        @case ('amp') {
          <path d="M70 22V8h60v14" fill="none" stroke="#a1a1aa" stroke-width="8" />
          <rect x="10" y="22" width="180" height="170" rx="14" fill="#27272a" stroke="var(--tone)" stroke-width="6" />
          <rect x="24" y="36" width="152" height="34" rx="6" fill="var(--tone)" />
          <g fill="#18181b"><circle cx="46" cy="53" r="9" /><circle cx="76" cy="53" r="9" /><circle cx="106" cy="53" r="9" /><circle cx="136" cy="53" r="9" /></g>
          <circle cx="100" cy="132" r="46" fill="#18181b" stroke="#52525b" stroke-width="6" />
        }
        @default {
          <circle cx="100" cy="100" r="98" fill="#101012" stroke="var(--tone)" stroke-width="3" />
          <g fill="none" stroke="#3a3a42" stroke-width="2"><circle cx="100" cy="100" r="84" /><circle cx="100" cy="100" r="70" /><circle cx="100" cy="100" r="56" /></g>
          <circle cx="100" cy="100" r="34" fill="var(--tone)" /><circle cx="100" cy="100" r="5" fill="#0a0a0a" />
        }
      }
    </svg>
    }
  `,
})
export class CategoryObject {
  readonly icon = input('');
  /** El icono es la URL de una imagen subida por el admin. */
  protected readonly custom = computed(() => /^https?:/.test(this.icon()));
}
