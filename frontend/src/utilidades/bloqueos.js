// Saca de una lista de fechas "AAAA-MM-DD" las que caen dentro de algún bloqueo { desde, hasta }.
// Las fechas en ese formato se pueden comparar como texto: "2026-11-23" < "2026-11-25".
export function quitarFechasBloqueadas(fechas, bloqueos = []) {
  return fechas.filter((f) => !bloqueos.some((b) => f >= b.desde && f <= b.hasta));
}