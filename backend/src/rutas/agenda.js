import { Router } from 'express';
import { z } from 'zod';
import prisma from '../db.js';
import { requiereSesion } from '../middlewares/requiereSesion.js';
import { requiereRol } from '../middlewares/requiereRol.js';
import { instanteArgentina, sumarDias } from '../servicios/horarios.js';
import { registrarAuditoria } from '../servicios/auditoria.js';
const router = Router();

// Todas las rutas: sesión + rol profesional
router.use(requiereSesion, requiereRol('profesional'));

const DIAS_MAXIMOS_CONSULTA = 31;

// La ficha de profesional de quien inició sesión (de la SESIÓN, nunca de la URL)
async function obtenerFichaProfesional(usuarioId) {
  return prisma.profesional.findUnique({ where: { usuarioId }, select: { id: true } });
}

// ---------------------------------------------------------------
// GET /api/agenda?desde=2026-11-09&hasta=2026-11-15 → MIS turnos en ese rango
// ---------------------------------------------------------------
const esquemaRango = z
  .object({
    desde: z.iso.date('Fecha "desde" inválida (AAAA-MM-DD)'),
    hasta: z.iso.date('Fecha "hasta" inválida (AAAA-MM-DD)'),
  })
  .refine((r) => r.desde <= r.hasta, '"desde" tiene que ser anterior o igual a "hasta"')
  .refine(
    (r) => (new Date(r.hasta) - new Date(r.desde)) / 86_400_000 <= DIAS_MAXIMOS_CONSULTA,
    `El rango no puede superar ${DIAS_MAXIMOS_CONSULTA} días`
  );

router.get('/', async (req, res) => {
  const consulta = esquemaRango.safeParse(req.query);
  if (!consulta.success) {
    return res.status(400).json({ error: consulta.error.issues[0].message });
  }
  const { desde, hasta } = consulta.data;

  const ficha = await obtenerFichaProfesional(req.usuario.id);
  if (!ficha) return res.status(403).json({ error: 'Tu cuenta no tiene ficha de profesional' });

  const turnos = await prisma.turno.findMany({
    where: {
      profesionalId: ficha.id, // ← la regla por RELACIÓN: solo los míos
      inicio: {
        gte: instanteArgentina(desde, '00:00'),
        lt: instanteArgentina(sumarDias(hasta, 1), '00:00'),
      },
    },
    select: {
      id: true,
      inicio: true,
      fin: true,
      estado: true,
      especialidad: { select: { nombre: true } },
      paciente: {
        select: { id: true, dni: true, fechaNacimiento: true, usuario: { select: { nombre: true } } },
      },
    },
    orderBy: { inicio: 'asc' },
  });

  res.json(
    turnos.map((t) => ({
      id: t.id,
      inicio: t.inicio,
      fin: t.fin,
      estado: t.estado,
      especialidad: t.especialidad.nombre,
      paciente: {
        id: t.paciente.id,
        nombre: t.paciente.usuario.nombre,
        dni: t.paciente.dni,
        fechaNacimiento: t.paciente.fechaNacimiento,
      },
    }))
  );
});

// ---------------------------------------------------------------
// PATCH /api/agenda/turnos/:id/estado  { "estado": "atendido" | "ausente" }
// ---------------------------------------------------------------
const esquemaEstado = z.object({
  estado: z.enum(['atendido', 'ausente'], 'Estado inválido: usá "atendido" o "ausente"'),
});

router.patch('/turnos/:id/estado', async (req, res) => {
  const cuerpo = esquemaEstado.safeParse(req.body);
  if (!cuerpo.success) {
    return res.status(400).json({ error: cuerpo.error.issues[0].message });
  }
  const { estado } = cuerpo.data;

  const ficha = await obtenerFichaProfesional(req.usuario.id);
  if (!ficha) return res.status(403).json({ error: 'Tu cuenta no tiene ficha de profesional' });

  const turno = await prisma.turno.findUnique({
    where: { id: req.params.id },
        select: { id: true, profesionalId: true, estado: true, inicio: true, pacienteId: true },
  });
  if (!turno) return res.status(404).json({ error: 'Turno no encontrado' });

  // Regla por relación: solo turnos de MI agenda
  if (turno.profesionalId !== ficha.id) {
    return res.status(403).json({ error: 'Ese turno no pertenece a tu agenda' });
  }
  if (turno.estado === 'cancelado') {
    return res.status(409).json({ error: 'No se puede modificar un turno cancelado' });
  }
  if (turno.inicio > new Date()) {
    return res.status(409).json({ error: 'Todavía no llegó el horario de este turno' });
  }

  // Actualización condicional: si mientras tanto alguien lo canceló, no se pisa
  const { count } = await prisma.turno.updateMany({
    where: { id: turno.id, estado: { in: ['reservado', 'atendido', 'ausente'] } },
    data: { estado },
  });
  if (count === 0) {
    return res.status(409).json({ error: 'El turno fue modificado por otra persona' });
  }

  await registrarAuditoria({
    usuarioId: req.usuario.id, accion: 'cambiar_estado_turno', entidad: 'turno', entidadId: turno.id,
    pacienteId: turno.pacienteId, detalle: { estado },
  });


  res.json({ id: turno.id, estado });
});

export default router;