import { t } from '../../core/i18n/i18n';
import { Category } from './models/catalog.models';

/** Dibujos disponibles para una categoría (los mismos que valida el backend). */
export const CATEGORY_ICONS = [
  { id: 'vinyl', get label() { return t('Vinilo', 'Vinyl'); } },
  { id: 'guitar', get label() { return t('Guitarra', 'Guitar'); } },
  { id: 'drum', get label() { return t('Batería', 'Drums'); } },
  { id: 'keyboard', get label() { return t('Teclado', 'Keyboard'); } },
  { id: 'headphones', get label() { return t('Audífonos', 'Headphones'); } },
  { id: 'mic', get label() { return t('Micrófono', 'Microphone'); } },
  { id: 'amp', get label() { return t('Amplificador', 'Amplifier'); } },
] as const;

const DEFAULTS: Record<string, { icon: string; color: string }> = {
  guitarras: { icon: 'guitar', color: '#f59e0b' },
  teclados: { icon: 'keyboard', color: '#38bdf8' },
  bateria: { icon: 'drum', color: '#fb7185' },
  accesorios: { icon: 'headphones', color: '#a78bfa' },
};

export function categoryStyle(category?: Partial<Category>): { icon: string; color: string } {
  const fallback = DEFAULTS[category?.slug ?? ''] ?? { icon: 'vinyl', color: '#1db954' };
  return { icon: category?.icon || fallback.icon, color: category?.color || fallback.color };
}
