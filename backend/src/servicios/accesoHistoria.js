// LA regla de quién puede LEER una historia clínica. Está en un solo lugar a propósito:
// todas las rutas le preguntan a esta función. Para cambiar la política, se cambia .env.
import prisma from '../db.js';

const POLITICAS_VALIDAS = ['todos', 'relacion'];
const politica = POLITICAS_VALIDAS.includes(process.env.POLITICA_LECTURA_HC)
  ? process.env.POLITICA_LECTURA_HC
  : 'todos';

export async function puedeLeerHistoria(usuario, pacienteId) {
  // Recepción y administración: nunca (no necesitan datos clínicos para su trabajo)
  if (!usuario.roles.includes('profesional')) return false;

  // Decisión actual: todos los profesionales leen todas las historias
  if (politica === 'todos') return true;

  // Política "relacion": solo si tuvo o tiene un turno (no cancelado) con ese paciente
  const ficha = await prisma.profesional.findUnique({
    where: { usuarioId: usuario.id },
    select: { id: true },
  });
  if (!ficha) return false;

  const turno = await prisma.turno.findFirst({
    where: { pacienteId, profesionalId: ficha.id, estado: { not: 'cancelado' } },
    select: { id: true },
  });
  return Boolean(turno);
}