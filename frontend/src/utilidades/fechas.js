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



const ZONA_HORARIA = 'America/Argentina/Buenos_Aires';

// Fecha de hoy en Argentina como "AAAA-MM-DD" (sirve para el atributo min del calendario)
export function fechaHoyArgentina() {
  return new Date().toLocaleDateString('en-CA', { timeZone: ZONA_HORARIA });
}

// "2026-11-16" + 60 → "2027-01-15"
export function sumarDias(fecha, dias) {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

// "2026-11-16" → "lunes, 16 de noviembre de 2026"
export function formatearFechaLarga(fecha) {
  return new Date(`${fecha}T00:00:00Z`).toLocaleDateString('es-AR', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}





const NOMBRES_DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

// [1, 3] → "lunes y miércoles"
export function nombresDeDias(dias) {
  const nombres = dias.map((d) => NOMBRES_DIAS[d]);
  if (nombres.length <= 1) return nombres[0] ?? '';
  return `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`;
}

// Próximas fechas (desde hoy) que caen en alguno de los días indicados
export function proximasFechas(diasSemana, desde, cantidad, maxDias) {
  const fechas = [];
  for (let i = 0; i <= maxDias && fechas.length < cantidad; i++) {
    const fecha = sumarDias(desde, i);
    const dia = new Date(`${fecha}T00:00:00Z`).getUTCDay();
    if (diasSemana.includes(dia)) fechas.push(fecha);
  }
  return fechas;
}

// "2026-11-16" → "lun, 16/11"
export function formatearFechaCorta(fecha) {
  return new Date(`${fecha}T00:00:00Z`).toLocaleDateString('es-AR', {
    timeZone: 'UTC',
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
  });
}



// Instante real (por ejemplo, el inicio de un turno) → "miércoles, 18/11/2026, 10:00"
// Acá SÍ usamos la zona de Argentina: es un momento concreto, no solo un día del calendario.
export function formatearFechaHora(textoIso) {
  return new Date(textoIso).toLocaleString('es-AR', {
    timeZone: ZONA_HORARIA,
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}


// Instante → "10:00" en hora de Argentina
export function formatearHora(textoIso) {
  return new Date(textoIso).toLocaleTimeString('es-AR', {
    timeZone: ZONA_HORARIA,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

// Fecha de nacimiento (guardada en UTC, sin hora) → edad en años cumplidos hoy
export function calcularEdad(fechaNacimientoIso) {
  const nacimiento = new Date(fechaNacimientoIso);
  const [anio, mes, dia] = fechaHoyArgentina().split('-').map(Number);
  let edad = anio - nacimiento.getUTCFullYear();
  const yaCumplio =
    mes > nacimiento.getUTCMonth() + 1 ||
    (mes === nacimiento.getUTCMonth() + 1 && dia >= nacimiento.getUTCDate());
  if (!yaCumplio) edad -= 1;
  return edad;
}