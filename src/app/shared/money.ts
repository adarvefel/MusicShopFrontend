/** Formato único de dinero: pesos colombianos. Muestra decimales solo si el valor los tiene. */
export const money = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  currencyDisplay: 'code', // «COP 1.250.000» en vez de «$», que se confunde con dólares
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
