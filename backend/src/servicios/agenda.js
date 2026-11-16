// Calcula la agenda de un profesional en una fecha: horarios posibles y si están libres.
// La usan tanto el listado de horarios como la reserva (misma regla en los dos lugares).
import prisma from '../db.js';
import {
  generarHorarios,
  instanteArgentina,
  fechaHoyArgentina,
  sumarDias,
  DIAS_MAXIMOS_ANTICIPACION,
} from './horarios.js';

export async function calcularAgenda(profesionalId, fecha) {
  // 1. Rango permitido
  const hoy = fechaHoyArgentina();
  if (fecha < hoy || fecha > sumarDias(hoy, DIAS_MAXIMOS_ANTICIPACION)) {
    return {
      error: `Elegí una fecha entre hoy y los próximos ${DIAS_MAXIMOS_ANTICIPACION} días`,
      estado: 400,
    };
  }

  // 2. Profesional (activo) con su disponibilidad y especialidades
  const profesional = await prisma.profesional.findUnique({
    where: { id: profesionalId },
    select: {
      id: true,
      usuarioId: true,
      usuario: { select: { nombre: true, activo: true } },
      disponibilidades: true,
      especialidades: { select: { especialidadId: true } },
    },
  });
  if (!profesional || !profesional.usuario.activo) {
    return { error: 'Profesional no encontrado', estado: 404 };
  }


  // 2 bis. ¿Ese día está bloqueado (vacaciones, congreso, feriado)? Entonces no hay horarios.
  const dia = new Date(`${fecha}T00:00:00Z`);
  const bloqueo = await prisma.bloqueo.findFirst({
    where: { profesionalId, desde: { lte: dia }, hasta: { gte: dia } },
    select: { id: true },
  });
  if (bloqueo) return { profesional, horarios: [], bloqueado: true };

  // 3. Turnos que ya ocupan horario ese día (de 00:00 a 00:00 del día siguiente, hora Argentina)
  const turnosOcupados = await prisma.turno.findMany({
    where: {
      profesionalId,
      ocupaHorario: true,
      inicio: {
        gte: instanteArgentina(fecha, '00:00'),
        lt: instanteArgentina(sumarDias(fecha, 1), '00:00'),
      },
    },
    select: { inicio: true },
  });
  const ocupados = new Set(turnosOcupados.map((t) => t.inicio.toISOString()));

  // 4. Horarios posibles, marcando cuáles están libres
  const horarios = generarHorarios(fecha, profesional.disponibilidades).map((h) => ({
    ...h,
    libre: !ocupados.has(h.inicio),
  }));

  return { profesional, horarios };
}