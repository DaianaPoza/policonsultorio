// "1990-05-10T00:00:00.000Z" → "10/05/1990"
// Usamos timeZone 'UTC' porque la fecha se guardó SIN hora (00:00 UTC).
// Con la hora de Argentina (UTC-3), las 00:00 UTC son las 21:00 del día ANTERIOR
// y mostraríamos 09/05/1990: un error clásico con fechas de nacimiento.
export function formatearFecha(textoIso) {
  if (!textoIso) return '';
  return new Date(textoIso).toLocaleDateString('es-AR', {
    timeZone: 'UTC',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}