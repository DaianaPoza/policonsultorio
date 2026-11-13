// 15000 → "$ 15.000" (formato argentino, sin decimales)
const formato = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });

export function formatearPesos(monto) {
  return formato.format(monto);
}