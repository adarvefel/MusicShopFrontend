import { t } from '../../../core/i18n/i18n';
import { ChangeDetectionStrategy, Component, output, signal } from '@angular/core';
import { Album, getCover, getTracks, searchAlbums } from '../data-access/musicbrainz';

export interface ImportedAlbum {
  name: string;
  description: string;
  cover: File | null;
}

/** Buscador de álbumes que rellena el formulario de producto. */
@Component({
  selector: 'app-album-import',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mb-6 rounded-2xl border border-zinc-800 p-4" aria-labelledby="import-title">
      <h2 id="import-title" class="font-display text-xl">{{ t('Importar desde un álbum', 'Import from an album') }}</h2>
      <p class="mb-3 text-sm text-zinc-400">{{ t('Datos de MusicBrainz. Precio, stock y categoría los pones tú.', 'Data from MusicBrainz. You set price, stock and category.') }}</p>

      <search>
        <form class="flex flex-wrap items-end gap-2" (submit)="search($event, q.value)">
          <div class="min-w-0 flex-1">
            <label for="album-q" class="mb-1 block text-sm text-zinc-300">{{ t('Álbum o artista', 'Album or artist') }}</label>
            <input #q id="album-q" type="search" required enterkeyhint="search" autocomplete="off"
              class="w-full rounded-lg border border-zinc-500 bg-zinc-900 px-3 py-2.5 text-zinc-100 outline-none focus:border-accent" />
          </div>
          <button type="submit" [disabled]="busy()" class="min-h-11 rounded-full bg-accent px-6 text-sm font-semibold text-black hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover disabled:opacity-60">{{ t('Buscar', 'Search') }}</button>
        </form>
      </search>

      <p role="status" class="mt-2 text-sm text-zinc-300">{{ status() }}</p>

      @if (results().length) {
        <ul class="mt-2 divide-y divide-zinc-800">
          @for (a of results(); track a.id) {
            <li class="flex items-center justify-between gap-3 py-2">
              <span class="min-w-0">
                <span class="block truncate text-zinc-100">{{ a.title }}</span>
                <span class="block truncate text-sm text-zinc-400">{{ a.artist }} · {{ a.year || t('s. f.', 'n.d.') }} · {{ a.type }}</span>
              </span>
              <button type="button" (click)="pick(a)" [disabled]="busy()" [attr.aria-label]="t('Usar ', 'Use ') + a.title + t(' de ', ' by ') + a.artist"
                class="min-h-11 shrink-0 rounded-full border border-zinc-500 px-4 text-sm hover:border-accent focus-visible:outline-2 focus-visible:outline-accent-hover disabled:opacity-60">{{ t('Usar', 'Use') }}</button>
            </li>
          }
        </ul>
      }
    </section>
  `,
})
export class AlbumImport {
  protected readonly t = t;
  readonly picked = output<ImportedAlbum>();

  protected readonly results = signal<Album[]>([]);
  protected readonly status = signal('');
  protected readonly busy = signal(false);

  protected async search(event: Event, text: string): Promise<void> {
    event.preventDefault();
    if (this.busy() || !text.trim()) return;
    this.busy.set(true);
    this.status.set(t('Buscando…', 'Searching…'));
    try {
      const found = await searchAlbums(text);
      this.results.set(found);
      this.status.set(found.length ? t(`${found.length} resultados.`, `${found.length} results.`) : t('No hay resultados.', 'No results.'));
    } catch {
      this.status.set(t('No se pudo consultar MusicBrainz. Inténtalo de nuevo.', 'Couldn’t query MusicBrainz. Please try again.'));
    } finally {
      this.busy.set(false);
    }
  }

  protected async pick(a: Album): Promise<void> {
    this.busy.set(true);
    this.status.set(t(`Importando “${a.title}”…`, `Importing “${a.title}”…`));
    const [tracks, cover] = await Promise.all([getTracks(a.id).catch(() => [] as string[]), getCover(a.id)]);
    const lines = [`${a.title}, ${t('de', 'by')} ${a.artist}${a.year ? ` (${a.year})` : ''}.`];
    if (tracks.length) lines.push('', t('Canciones:', 'Songs:'), ...tracks.map((t, i) => `${i + 1}. ${t}`));
    this.picked.emit({
      name: `${a.artist} - ${a.title}`.slice(0, 120),
      description: lines.join('\n').slice(0, 5000),
      cover,
    });
    this.results.set([]);
    const missing = [!tracks.length && t('canciones', 'songs'), !cover && t('portada', 'cover')].filter(Boolean).join(t(' ni ', ' or '));
    this.status.set(t(`“${a.title}” importado${missing ? ` (sin ${missing})` : ''}. Revisa el formulario.`, `“${a.title}” imported${missing ? ` (without ${missing})` : ''}. Check the form.`));
    this.busy.set(false);
  }
}
