// LA regla de quién puede ver un curso. Todas las rutas de cursos le preguntan a esta función.
import prisma from '../db.js';

export async function esProfesionalDelCurso(usuarioId, cursoId) {
  const asignacion = await prisma.cursoProfesional.findFirst({
    where: { cursoId, profesional: { usuarioId } },
    select: { cursoId: true },
  });
  return Boolean(asignacion);
}

// Devuelve { ok: true, pacienteId? } o { ok: false, estado, error }
export async function verificarAccesoCurso(usuario, cursoId) {
  const curso = await prisma.curso.findUnique({ where: { id: cursoId }, select: { id: true, estado: true } });
  if (!curso) return { ok: false, estado: 404, error: 'Curso no encontrado' };

  if (usuario.roles.includes('admin')) return { ok: true };

  if (usuario.roles.includes('profesional') && (await esProfesionalDelCurso(usuario.id, cursoId))) {
    return { ok: true };
  }

  if (usuario.roles.includes('paciente')) {
    // Un curso no publicado, para un paciente, "no existe"
    if (curso.estado !== 'publicado') return { ok: false, estado: 404, error: 'Curso no encontrado' };

    const inscripcion = await prisma.inscripcion.findFirst({
      where: { cursoId, paciente: { usuarioId: usuario.id } },
      select: { estado: true, pacienteId: true },
    });
    if (!inscripcion || inscripcion.estado === 'cancelada') {
      return { ok: false, estado: 403, error: 'No estás inscripto/a en este curso' };
    }
    if (inscripcion.estado === 'pendiente_pago') {
      return { ok: false, estado: 403, error: 'Inscripción pendiente de pago. Acercate a recepción para registrarlo.' };
    }
    return { ok: true, pacienteId: inscripcion.pacienteId };
  }

  return { ok: false, estado: 403, error: 'No tenés acceso a este curso' };
}