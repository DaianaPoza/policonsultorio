import { Router } from 'express';
import { z } from 'zod';
import prisma from '../db.js';
import { requiereSesion } from '../middlewares/requiereSesion.js';
import { requiereRol } from '../middlewares/requiereRol.js';
import { registrarAuditoria } from '../servicios/auditoria.js';
import {
  aMinutos,
  generarHorarios,
  instanteArgentina,
  fechaHoyArgentina,
  fechaArgentinaDe,
  sumarDias,
  DIAS_MAXIMOS_ANTICIPACION,
} from '../servicios/horarios.js';

const router = Router();

// Profesional (solo su agenda) o admin (cualquiera). Recepción no edita agendas.
router.use(requiereSesion, requiereRol('profesional', 'admin'));

const NOMBRES_DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

function responderErrorValidacion(res, resultado) {
  return res.status(400).json({
    error: 'Datos inválidos',
    detalles: resultado.error.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message })),
  });
}

// "AAAA-MM-DD" → valor para columnas @db.Date
const aFechaBase = (fecha) => new Date(`${fecha}T00:00:00Z`);
const aTextoFecha = (fecha) => fecha.toISOString().slice(0, 10);

// ===================== permisos =====================

// Devuelve el profesional si quien pide puede gestionar su agenda; si no, responde y devuelve null
async function autorizarAgenda(req, res) {
  const profesional = await prisma.profesional.findUnique({
    where: { id: req.params.profesionalId },
    select: { id: true, usuarioId: true, usuario: { select: { nombre: true } } },
  });
  if (!profesional) {
    res.status(404).json({ error: 'Profesional no encontrado' });
    return null;
  }
  const esSuAgenda = profesional.usuarioId === req.usuario.id;
  if (!esSuAgenda && !req.usuario.roles.includes('admin')) {
    res.status(403).json({ error: 'Solo podés gestionar tu propia agenda' });
    return null;
  }
  return profesional;
}

// Turnos reservados (futuros) dentro de un conjunto de condiciones, con datos para avisar al paciente
async function buscarTurnosReservados(where) {
  const turnos = await prisma.turno.findMany({
    where: { ...where, estado: 'reservado', inicio: { ...where.inicio, gt: new Date() } },
    select: {
      id: true,
      inicio: true,
      paciente: { select: { id: true, telefono: true, usuario: { select: { nombre: true } } } },
    },
    orderBy: { inicio: 'asc' },
  });
  return turnos.map((t) => ({
    id: t.id,
    inicio: t.inicio,
    paciente: { id: t.paciente.id, nombre: t.paciente.usuario.nombre, telefono: t.paciente.telefono },
  }));
}

// ===================== esquemas =====================

const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Hora inválida (HH:MM)');

const esquemaBloque = z
  .object({
    diaSemana: z.coerce.number().int().min(0, 'Día inválido').max(6, 'Día inválido'),
    horaInicio: hora,
    horaFin: hora,
    duracionMin: z.coerce.number().int().min(10, 'Mínimo 10 minutos').max(120, 'Máximo 120 minutos'),
  })
  .refine((b) => aMinutos(b.horaInicio) < aMinutos(b.horaFin), { message: 'La hora de fin tiene que ser posterior al inicio', path: ['horaFin'] })
  .refine((b) => aMinutos(b.horaFin) - aMinutos(b.horaInicio) >= b.duracionMin, {
    message: 'En la franja no entra ni un turno de esa duración',
    path: ['duracionMin'],
  });

const esquemaDisponibilidad = z.object({
  bloques: z.array(esquemaBloque).max(30, 'Demasiadas franjas'),
});

const esquemaBloqueo = z
  .object({
    desde: z.iso.date('Fecha "desde" inválida (AAAA-MM-DD)'),
    hasta: z.iso.date('Fecha "hasta" inválida (AAAA-MM-DD)'),
    motivo: z.string().trim().min(3, 'Indicá un motivo').max(200),
  })
  .refine((b) => b.desde <= b.hasta, { message: '"Hasta" tiene que ser igual o posterior a "desde"', path: ['hasta'] })
  .refine((b) => b.hasta >= fechaHoyArgentina(), { message: 'El bloqueo no puede estar completamente en el pasado', path: ['hasta'] })
  .refine((b) => b.hasta <= sumarDias(b.desde, 365), { message: 'Un bloqueo no puede durar más de un año', path: ['hasta'] });

// Franjas del mismo día que se pisan → mensaje de error, o null si está todo bien
function buscarSuperposicion(bloques) {
  const ordenados = [...bloques].sort((a, b) => a.diaSemana - b.diaSemana || aMinutos(a.horaInicio) - aMinutos(b.horaInicio));
  for (let i = 1; i < ordenados.length; i++) {
    const anterior = ordenados[i - 1];
    const actual = ordenados[i];
    if (anterior.diaSemana === actual.diaSemana && aMinutos(actual.horaInicio) < aMinutos(anterior.horaFin)) {
      return `Las franjas del ${NOMBRES_DIAS[actual.diaSemana]} se superponen (${anterior.horaInicio}–${anterior.horaFin} y ${actual.horaInicio}–${actual.horaFin})`;
    }
  }
  return null;
}

// =============================================================
// GET /api/gestion-agenda/mia → el id de mi ficha de profesional (para la pantalla)
// =============================================================
router.get('/mia', async (req, res) => {
  const ficha = await prisma.profesional.findUnique({
    where: { usuarioId: req.usuario.id },
    select: { id: true, usuario: { select: { nombre: true } } },
  });
  if (!ficha) return res.status(404).json({ error: 'Tu cuenta no tiene ficha de profesional' });
  res.json({ profesionalId: ficha.id, nombre: ficha.usuario.nombre });
});

// =============================================================
// DISPONIBILIDAD SEMANAL
// =============================================================

router.get('/:profesionalId/disponibilidad', async (req, res) => {
  const profesional = await autorizarAgenda(req, res);
  if (!profesional) return;

  const bloques = await prisma.disponibilidad.findMany({
    where: { profesionalId: profesional.id },
    select: { diaSemana: true, horaInicio: true, horaFin: true, duracionMin: true },
    orderBy: [{ diaSemana: 'asc' }, { horaInicio: 'asc' }],
  });
  res.json({ profesional: { id: profesional.id, nombre: profesional.usuario.nombre }, bloques });
});

// PUT → reemplaza TODAS las franjas. Avisa qué turnos ya reservados quedan fuera del horario nuevo.
router.put('/:profesionalId/disponibilidad', async (req, res) => {
  const profesional = await autorizarAgenda(req, res);
  if (!profesional) return;

  const resultado = esquemaDisponibilidad.safeParse(req.body);
  if (!resultado.success) return responderErrorValidacion(res, resultado);
  const { bloques } = resultado.data;

  const superposicion = buscarSuperposicion(bloques);
  if (superposicion) return res.status(400).json({ error: superposicion });

  await prisma.$transaction([
    prisma.disponibilidad.deleteMany({ where: { profesionalId: profesional.id } }),
    prisma.disponibilidad.createMany({ data: bloques.map((b) => ({ ...b, profesionalId: profesional.id })) }),
  ]);

  // Los turnos ya reservados NO se tocan: solo los listamos para que alguien avise y reprograme
  const hoy = fechaHoyArgentina();
  const reservados = await buscarTurnosReservados({
    profesionalId: profesional.id,
    inicio: { lt: instanteArgentina(sumarDias(hoy, DIAS_MAXIMOS_ANTICIPACION + 1), '00:00') },
  });
  const turnosAfectados = reservados.filter((t) => {
    const fecha = fechaArgentinaDe(t.inicio);
    const horariosNuevos = generarHorarios(fecha, bloques, new Date(0)).map((h) => h.inicio);
    return !horariosNuevos.includes(t.inicio.toISOString());
  });

  await registrarAuditoria({
    usuarioId: req.usuario.id,
    accion: 'cambiar_disponibilidad',
    entidad: 'profesional',
    entidadId: profesional.id,
    detalle: { franjas: bloques.length },
  });
  res.json({ bloques, turnosAfectados });
});

// =============================================================
// BLOQUEOS (vacaciones, congresos, feriados)
// =============================================================

router.get('/:profesionalId/bloqueos', async (req, res) => {
  const profesional = await autorizarAgenda(req, res);
  if (!profesional) return;

  const bloqueos = await prisma.bloqueo.findMany({
    where: { profesionalId: profesional.id, hasta: { gte: aFechaBase(fechaHoyArgentina()) } }, // vigentes y futuros
    select: { id: true, desde: true, hasta: true, motivo: true },
    orderBy: { desde: 'asc' },
  });
  res.json(bloqueos.map((b) => ({ ...b, desde: aTextoFecha(b.desde), hasta: aTextoFecha(b.hasta) })));
});

router.post('/:profesionalId/bloqueos', async (req, res) => {
  const profesional = await autorizarAgenda(req, res);
  if (!profesional) return;

  const resultado = esquemaBloqueo.safeParse(req.body);
  if (!resultado.success) return responderErrorValidacion(res, resultado);
  const { desde, hasta, motivo } = resultado.data;

  const bloqueo = await prisma.bloqueo.create({
    data: { profesionalId: profesional.id, desde: aFechaBase(desde), hasta: aFechaBase(hasta), motivo, creadoPorId: req.usuario.id },
    select: { id: true },
  });

  // Turnos ya reservados dentro del período: se informan, no se cancelan solos
  const turnosAfectados = await buscarTurnosReservados({
    profesionalId: profesional.id,
    inicio: { gte: instanteArgentina(desde, '00:00'), lt: instanteArgentina(sumarDias(hasta, 1), '00:00') },
  });

  await registrarAuditoria({
    usuarioId: req.usuario.id,
    accion: 'crear_bloqueo',
    entidad: 'profesional',
    entidadId: profesional.id,
    detalle: { desde, hasta },
  });
  res.status(201).json({ id: bloqueo.id, desde, hasta, motivo, turnosAfectados });
});

router.delete('/:profesionalId/bloqueos/:bloqueoId', async (req, res) => {
  const profesional = await autorizarAgenda(req, res);
  if (!profesional) return;

  // Buscamos por los DOS ids: un bloqueo de otro profesional "no existe" para esta ruta (anti-IDOR)
  const { count } = await prisma.bloqueo.deleteMany({
    where: { id: req.params.bloqueoId, profesionalId: profesional.id },
  });
  if (count === 0) return res.status(404).json({ error: 'Bloqueo no encontrado' });

  await registrarAuditoria({
    usuarioId: req.usuario.id,
    accion: 'eliminar_bloqueo',
    entidad: 'profesional',
    entidadId: profesional.id,
    detalle: { bloqueoId: req.params.bloqueoId },
  });
  res.json({ ok: true });
});

export default router;