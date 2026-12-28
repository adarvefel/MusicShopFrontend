import { readXlsx, writeXlsx } from '../../../shared/files/xlsx';
import { Product } from '../../catalog/models/catalog.models';
import { PRODUCT_HEADER, planImport, productRows } from './product-sheet';

const category = { id: 'c1', name: 'Batería', slug: 'bateria' };
const product = {
  id: 'p1', name: 'Caja <14"> & aros', description: 'Línea 1\nLínea 2', price: 99.5, finalPrice: 99.5,
  discountPercent: 0, stock: 3, images: [], imageUrl: '', category,
} as Product;

describe('Excel de productos', () => {
  it('escribe y vuelve a leer sin cambios', async () => {
    const rows = await readXlsx(writeXlsx([{ name: 'Productos', rows: productRows([product]) }]));
    expect(rows[1]).toEqual(['p1', product.name, product.description, '99.5', '3', 'Batería']);
    expect(planImport(rows, [product], [category])).toEqual([]);
  });

  it('actualiza solo lo cambiado, crea filas sin ID y avisa de errores', () => {
    const plan = planImport(
      [
        PRODUCT_HEADER,
        ['p1', '', '', '120,5', '', 'bateria'],
        ['', 'Nuevo', 'Desc', '10', '1', 'Batería'],
        ['', 'Malo', 'Desc', '-1', '1', 'Batería'],
      ],
      [product],
      [category],
    );
    expect(plan.map((r) => r.kind)).toEqual(['update', 'create', 'error']);
    expect(plan[0]).toMatchObject({ body: { price: 120.5 } });
  });
});
