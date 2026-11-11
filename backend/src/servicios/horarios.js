// Cálculo de horarios. NO usa Express ni la base de datos: recibe datos y devuelve datos.
// Esto se llama "función pura" y es fácil de probar por separado.

export const ZONA_HORARIA = 'America/Argentina/Buenos_Aires';
const DESFASE_ARGENTINA = '-03:00'; // Argentina no tiene horario de verano actualmente
export const DIAS_MAXIMOS_ANTICIPACION = 60;

// "09:20" → 560 (minutos desde la medianoche)
export function aMinutos(hora) {
  const [horas, minutos] = hora.split(':').map(Number);
  return horas * 60 + minutos;
}

// 560 → "09:20"
export function aHora(minutos) {
  const horas = String(Math.floor(minutos / 60)).padStart(2, '0');
  const resto = String(minutos % 60).padStart(2, '0');
  return `${horas}:${resto}`;
}

// "2026-11-16" → 1 (lunes). Una fecha sin hora: el día de la semana no depende de la zona.
export function diaDeLaSemana(fecha) {
  return new Date(`${fecha}T00:00:00Z`).getUTCDay();
}

// "2026-11-16" + "09:00" (hora de Argentina) → instante exacto (2026-11-16T12:00:00.000Z)
export function instanteArgentina(fecha, hora) {
  return new Date(`${fecha}T${hora}:00${DESFASE_ARGENTINA}`);
}

// Fecha de hoy en Argentina, como "AAAA-MM-DD" (el formato 'en-CA' da justo ese orden)
export function fechaHoyArgentina() {
  return new Date().toLocaleDateString('en-CA', { timeZone: ZONA_HORARIA });
}

// "2026-11-16" + 3 → "2026-11-19"
export function sumarDias(fecha, dias) {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

// Genera los horarios posibles de una fecha según los bloques de disponibilidad.
// "ahora" se recibe como parámetro para poder probar la función con cualquier momento.
export function generarHorarios(fecha, disponibilidades, ahora = new Date()) {
  const dia = diaDeLaSemana(fecha);
  const horarios = [];

  for (const bloque of disponibilidades.filter((b) => b.diaSemana === dia)) {
    const finBloque = aMinutos(bloque.horaFin);

    // Avanzamos de a "duracionMin" mientras el turno completo entre en el bloque
    for (let m = aMinutos(bloque.horaInicio); m + bloque.duracionMin <= finBloque; m += bloque.duracionMin) {
      const hora = aHora(m);
      const inicio = instanteArgentina(fecha, hora);
      if (inicio <= ahora) continue; // ya pasó

      const fin = new Date(inicio.getTime() + bloque.duracionMin * 60 * 1000);
      horarios.push({
        hora,
        inicio: inicio.toISOString(),
        fin: fin.toISOString(),
        duracionMin: bloque.duracionMin,
      });
    }
  }

  return horarios.sort((a, b) => a.inicio.localeCompare(b.inicio));
}


// Instante → fecha "AAAA-MM-DD" según el calendario de Argentina
// (2026-11-17T01:00Z es todavía el 16/11 en Argentina, a las 22:00)
export function fechaArgentinaDe(instante) {
  return instante.toLocaleDateString('en-CA', { timeZone: ZONA_HORARIA });
}