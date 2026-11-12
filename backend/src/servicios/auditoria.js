// Registra QUIÉN hizo QUÉ sobre QUÉ y CUÁNDO. Nunca guardar acá el contenido clínico.
import prisma from '../db.js';

export async function registrarAuditoria({ usuarioId, accion, entidad, entidadId, pacienteId = null, detalle }) {
  await prisma.auditoria.create({
    data: { usuarioId, accion, entidad, entidadId, pacienteId, detalle },
  });
}