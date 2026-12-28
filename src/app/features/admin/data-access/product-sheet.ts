import { t } from '../../../core/i18n/i18n';
import { Cell } from '../../../shared/files/xlsx';
import { Category, Product } from '../../catalog/models/catalog.models';
import { ProductInput } from './admin.service';

export const PRODUCT_HEADER = ['ID', 'Nombre', 'Descripción', 'Precio', 'Stock', 'Categoría'];

export const productRows = (products: Product[]): Cell[][] => [
  PRODUCT_HEADER,
  ...products.map((p) => [String(p.id), p.name, p.description, p.price, p.stock, p.category.name]),
];

export type ImportRow =
  | { row: number; kind: 'create'; name: string; body: ProductInput }
  | { row: number; kind: 'update'; name: string; id: string; body: Partial<ProductInput>; changes: string[] }
  | { row: number; kind: 'error'; name: string; message: string };

const clean = (s: string) => s.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/**
 * Decide qué hacer con cada fila: con ID se actualiza solo lo que cambió; sin ID se crea.
 * Una celda vacía deja el valor como está. Las filas sin cambios no aparecen.
 */
export function planImport(rows: string[][], products: Product[], categories: Category[]): ImportRow[] {
  const header = (rows[0] ?? []).map(clean);
  const column = PRODUCT_HEADER.map((h) => header.indexOf(clean(h)));
  if (column.some((i) => i < 0)) throw new Error(t(`Faltan columnas. La primera fila debe tener: ${PRODUCT_HEADER.join(', ')}.`, `Missing columns. The first row must contain: ${PRODUCT_HEADER.join(', ')}.`));

  const byId = new Map(products.map((p) => [String(p.id), p]));
  const plan: ImportRow[] = [];
  const seen = new Set<string>();

  rows.slice(1).forEach((cells, index) => {
    const row = index + 2;
    const [id, name, description, price, stock, category] = column.map((i) => (cells[i] ?? '').trim());
    if (![id, name, description, price, stock, category].some(Boolean)) return;
    const fail = (message: string): void => {
      plan.push({ row, kind: 'error', name: name || id, message });
    };

    const priceValue = Number(price.replace(',', '.'));
    const stockValue = Number(stock);
    const found = categories.find((c) => clean(c.name) === clean(category));
    if (price && !(priceValue > 0)) return fail(t('El precio debe ser un número mayor que 0.', 'Price must be a number greater than 0.'));
    if (stock && !(Number.isInteger(stockValue) && stockValue >= 0)) return fail(t('El stock debe ser un entero de 0 o más.', 'Stock must be a whole number, 0 or more.'));
    if (category && !found) return fail(t(`No existe la categoría “${category}”.`, `The category “${category}” does not exist.`));
    if (name.length > 120) return fail(t('El nombre supera los 120 caracteres.', 'The name exceeds 120 characters.'));
    if (description.length > 5000) return fail(t('La descripción supera los 5000 caracteres.', 'The description exceeds 5000 characters.'));

    if (!id) {
      if (!name || !description || !price || !stock || !found) return fail(t('Un producto nuevo necesita nombre, descripción, precio, stock y categoría.', 'A new product needs name, description, price, stock and category.'));
      if (products.some((p) => clean(p.name) === clean(name))) return fail(t('Ya hay un producto con ese nombre; pon su ID para actualizarlo.', 'A product with that name already exists; add its ID to update it.'));
      plan.push({ row, kind: 'create', name, body: { name, description, price: priceValue, stock: stockValue, categoryId: found.id } });
      return;
    }

    const current = byId.get(id);
    if (!current) return fail(t('No hay ningún producto con ese ID.', 'There is no product with that ID.'));
    if (seen.has(id)) return fail(t('Ese ID está repetido en el archivo.', 'That ID is repeated in the file.'));
    seen.add(id);

    const body: Partial<ProductInput> = {};
    const changes: string[] = [];
    if (name && name !== current.name) {
      body.name = name;
      changes.push(t('nombre', 'name'));
    }
    if (description && description.replace(/\r\n/g, '\n') !== current.description.replace(/\r\n/g, '\n').trim()) {
      body.description = description;
      changes.push(t('descripción', 'description'));
    }
    if (price && priceValue !== current.price) {
      body.price = priceValue;
      changes.push(`${t('precio', 'price')} ${current.price} → ${priceValue}`);
    }
    if (stock && stockValue !== current.stock) {
      body.stock = stockValue;
      changes.push(`stock ${current.stock} → ${stockValue}`);
    }
    if (found && String(found.id) !== String(current.category.id)) {
      body.categoryId = found.id;
      changes.push(`${t('categoría', 'category')} → ${found.name}`);
    }
    if (changes.length) plan.push({ row, kind: 'update', name: current.name, id, body, changes });
  });
  return plan;
}
