import { t } from '../../../core/i18n/i18n';
export interface Recommendation { slug: string; name: string; genres: string[] }

const RULES: { slug: string; name: string; re: RegExp }[] = [
  { slug: 'guitarras', get name() { return t('Guitarras', 'Guitars'); }, re: /rock|metal|punk|grunge|blues|indie|alternative|hard|folk|country/ },
  { slug: 'teclados', get name() { return t('Teclados', 'Keyboards'); }, re: /jazz|classical|piano|electro|synth|house|techno|ambient|soul|new age|edm|dance|pop/ },
  { slug: 'bateria', get name() { return t('Batería', 'Drums'); }, re: /hip.?hop|rap|funk|latin|reggae|reggaeton|urbano|cumbia|tropical|trap|drum|salsa|afro|r&b/ },
];

/** Nombres (sobre todo de iTunes) que las reglas generales clasificarían mal o no reconocerían. */
const OVERRIDES: Record<string, string> = {
  'r&b/soul': 'bateria',
  'pop latino': 'bateria',
  'música tropical': 'bateria',
  'música mexicana': 'guitarras',
  'regional mexicano': 'guitarras',
  'singer/songwriter': 'guitarras',
};

/** Unifica mayúsculas para que «rock» y «Rock» cuenten como el mismo género. */
export function normalizeGenre(genre: string): string {
  return genre
    .trim()
    .toLowerCase()
    .replace(/(^|[\s/&-])(\p{L})/gu, (_, sep: string, c: string) => sep + c.toUpperCase())
    .replace(/\bEdm\b/, 'EDM');
}

/** Mapea géneros top a categorías de la tienda, ordenadas por afinidad. Sin coincidencias -> accesorios. */
export function recommendCategories(genres: string[]): Recommendation[] {
  const hits = new Map<string, { name: string; genres: Set<string>; score: number }>();
  const names = genres.map(normalizeGenre);
  for (const g of names) {
    const lower = g.toLowerCase();
    const override = OVERRIDES[lower];
    const rule = RULES.find((r) => (override ? r.slug === override : r.re.test(lower)));
    if (!rule) continue;
    const h = hits.get(rule.slug) ?? { name: rule.name, genres: new Set<string>(), score: 0 };
    h.score++;
    h.genres.add(g);
    hits.set(rule.slug, h);
  }
  const list = [...hits.entries()]
    .sort((a, b) => b[1].score - a[1].score)
    .map(([slug, h]) => ({ slug, name: h.name, genres: [...h.genres].slice(0, 3) }));
  if (list.length === 0 && genres.length > 0) list.push({ slug: 'accesorios', name: t('Accesorios', 'Accessories'), genres: [...new Set(names)].slice(0, 3) });
  return list;
}

export interface GenreShare { genre: string; count: number; pct: number; rel: number }

/** Géneros más repetidos entre tus artistas: pct = % del total mostrado, rel = ancho relativo al mayor (0-1). */
export function genreBreakdown(genres: string[], limit = 6): GenreShare[] {
  const counts = new Map<string, number>();
  for (const g of genres.map(normalizeGenre)) counts.set(g, (counts.get(g) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit);
  const total = top.reduce((s, [, c]) => s + c, 0);
  const max = top[0]?.[1] ?? 1;
  return top.map(([genre, count]) => ({ genre, count, pct: Math.round((count / total) * 100), rel: count / max }));
}

export type TimeRange = 'short_term' | 'medium_term' | 'long_term';
export const TIME_RANGES: { id: TimeRange; label: string }[] = [
  { id: 'short_term', get label() { return t('4 semanas', '4 weeks'); } },
  { id: 'medium_term', get label() { return t('6 meses', '6 months'); } },
  { id: 'long_term', get label() { return t('Siempre', 'All time'); } },
];
