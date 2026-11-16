import { Router } from 'express';
import { z } from 'zod';
import prisma from '../db.js';
import { requiereSesion } from '../middlewares/requiereSesion.js';
import { requiereRol } from '../middlewares/requiereRol.js';
import { calcularAgenda } from '../servicios/agenda.js';
import { fechaArgentinaDe } from '../servicios/horarios.js';
import { enviarConfirmacionTurno } from '../servicios/correosTurnos.js';

const router = Router();
router.use(requiereSesion);

// Recepción y administración pueden gestionar turnos de cualquier paciente
const esAdministrativo = (usuario) => usuario.roles.some((r) => ['recepcion', 'admin'].includes(r));

// Error propio para cortar una transacción cuando el turno cambió mientras tanto
class ErrorTurnoModificado extends Error {}

// Qué datos devolvemos de un turno
const seleccionTurno = {
  id: true,
  inicio: true,
  fin: true,
  estado: true,
  creadoEn: true,
  canceladoEn: true,
  emailEstado: true,
  especialidad: { select: { nombre: true } },
  profesional: { select: { id: true, matricula: true, usuario: { select: { nombre: true } } } },
};

function darFormaTurno(t) {
  return {
    id: t.id,
    inicio: t.inicio,
    fin: t.fin,
    estado: t.estado,
    especialidad: t.especialidad.nombre,
    profesional: { id: t.profesional.id, nombre: t.profesional.usuario.nombre, matricula: t.profesional.matricula },
    creadoEn: t.creadoEn,
    canceladoEn: t.canceladoEn,
    emailEstado: t.emailEstado,
  };
}

function responderDatosInvalidos(res, resultado) {
  return res.status(400).json({
    error: 'Datos inválidos',
    detalles: resultado.error.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message })),
  });
}

const esquemaReserva = z.object({
  pacienteId: z.string().min(1).optional(), // solo lo usan recepción y admin
  profesionalId: z.string().min(1, 'Falta el profesional'),
  especialidadId: z.coerce.number().int().positive('Especialidad inválida'),
  inicio: z.iso.datetime('Horario inválido'),
});

const esquemaReprogramacion = z.object({
  inicio: z.iso.datetime('Horario inválido'),
});

// ---------------------------------------------------------------
// Verifica que un horario se pueda reservar. Lo usan "reservar" y "reprogramar".
// Devuelve { horario } si está todo bien, o { estado, error } si no.
// ---------------------------------------------------------------
async function verificarHorario({ profesionalId, especialidadId, inicio, pacienteUsuarioId }) {
  // Recalculamos la agenda en el servidor: no confiamos en lo que mostró el navegador
  const instante = new Date(inicio);
  const agenda = await calcularAgenda(profesionalId, fechaArgentinaDe(instante));
  if (agenda.error) return { estado: agenda.estado, error: agenda.error };
    if (agenda.bloqueado) return { estado: 409, error: 'El profesional no atiende ese día' };
  const { profesional, horarios } = agenda;

  if (profesional.usuarioId === pacienteUsuarioId) {
    return { estado: 400, error: 'Un profesional no puede tener un turno consigo mismo/a' };
  }
  if (!profesional.especialidades.some((e) => e.especialidadId === especialidadId)) {
    return { estado: 400, error: 'El profesional no atiende esa especialidad' };
  }
  const horario = horarios.find((h) => h.inicio === instante.toISOString());
  if (!horario) return { estado: 400, error: 'Ese horario no corresponde a la agenda del profesional' };
  if (!horario.libre) return { estado: 409, error: 'Ese horario ya fue reservado. Elegí otro.' };

  return { horario };
}

// ---------------------------------------------------------------
// Carga un turno y comprueba que quien pide pueda modificarlo:
// el dueño del turno, recepción o admin; y solo si está reservado y es futuro.
// Si algo falla, responde el error y devuelve null.
// ---------------------------------------------------------------
async function cargarTurnoModificable(req, res, accion) {
  const turno = await prisma.turno.findUnique({
    where: { id: req.params.id },
    select: {
      id: true,
      estado: true,
      inicio: true,
      pacienteId: true,
      profesionalId: true,
      especialidadId: true,
      paciente: { select: { usuarioId: true } },
    },
  });
  if (!turno) {
    res.status(404).json({ error: 'Turno no encontrado' });
    return null;
  }

  const esSuTurno = turno.paciente.usuarioId === req.usuario.id;
  if (!esSuTurno && !esAdministrativo(req.usuario)) {
    res.status(403).json({ error: `No tenés permiso para ${accion} este turno` });
    return null;
  }
  if (turno.estado !== 'reservado') {
    res.status(409).json({ error: `Solo se pueden ${accion} turnos en estado reservado` });
    return null;
  }
  if (turno.inicio <= new Date()) {
    res.status(409).json({ error: `No se puede ${accion} un turno que ya comenzó o pasó` });
    return null;
  }
  return turno;
}

// ---------------------------------------------------------------
// POST /api/turnos → reservar un turno
//   · Paciente: para sí mismo (el paciente sale de la SESIÓN).
//   · Recepción/admin: para el paciente que indiquen en "pacienteId".
// ---------------------------------------------------------------
router.post('/', requiereRol('paciente', 'recepcion', 'admin'), async (req, res) => {
  const resultado = esquemaReserva.safeParse(req.body);
  if (!resultado.success) return responderDatosInvalidos(res, resultado);
  const { pacienteId, profesionalId, especialidadId, inicio } = resultado.data;

  // 1. ¿Para quién es el turno?
  let paciente;
  if (pacienteId) {
    // Mandar un pacienteId solo está permitido al personal administrativo.
    // Si un paciente lo intenta (por ejemplo, Ana con el id de Luis), se rechaza.
    if (!esAdministrativo(req.usuario)) {
      return res.status(403).json({ error: 'Solo recepción o administración puede sacar turnos para otra persona' });
    }
    paciente = await prisma.paciente.findUnique({ where: { id: pacienteId }, select: { id: true, usuarioId: true } });
    if (!paciente) return res.status(404).json({ error: 'Paciente no encontrado' });
  } else {
    if (!req.usuario.roles.includes('paciente')) {
      return res.status(400).json({ error: 'Indicá para qué paciente es el turno' });
    }
    paciente = await prisma.paciente.findUnique({ where: { usuarioId: req.usuario.id }, select: { id: true, usuarioId: true } });
    if (!paciente) return res.status(403).json({ error: 'Tu cuenta no tiene ficha de paciente' });
  }

  // 2. ¿El horario es válido y está libre?
  const verificacion = await verificarHorario({ profesionalId, especialidadId, inicio, pacienteUsuarioId: paciente.usuarioId });
  if (verificacion.error) return res.status(verificacion.estado).json({ error: verificacion.error });
  const { horario } = verificacion;

  // 3. Guardar. Si otro pedido ganó en el último milisegundo, la BASE lo rechaza (P2002)
  let turno;
  try {
    turno = await prisma.turno.create({
      data: {
        pacienteId: paciente.id,
        profesionalId,
        especialidadId,
        inicio: new Date(horario.inicio),
        fin: new Date(horario.fin),
        creadoPorId: req.usuario.id, // queda registrado si lo sacó el paciente o recepción
      },
      select: seleccionTurno,
    });
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json({ error: 'Ese horario acaba de ser reservado por otra persona. Elegí otro.' });
    }
    throw error;
  }

  // 4. El turno YA está guardado. El correo es un paso aparte: si falla, el turno se conserva.
  const emailEstado = await enviarConfirmacionTurno(turno.id);
  res.status(201).json({ ...darFormaTurno(turno), emailEstado });
});

// ---------------------------------------------------------------
// GET /api/turnos/mios → los turnos del paciente que inició sesión
// ---------------------------------------------------------------
router.get('/mios', requiereRol('paciente'), async (req, res) => {
  const turnos = await prisma.turno.findMany({
    where: { paciente: { usuarioId: req.usuario.id } }, // filtro por RELACIÓN con la sesión
    select: seleccionTurno,
    orderBy: { inicio: 'asc' },
  });
  res.json(turnos.map(darFormaTurno));
});

// ---------------------------------------------------------------
// GET /api/turnos/paciente/:pacienteId → turnos de un paciente (recepción y admin)
// ---------------------------------------------------------------
router.get('/paciente/:pacienteId', requiereRol('recepcion', 'admin'), async (req, res) => {
  const paciente = await prisma.paciente.findUnique({ where: { id: req.params.pacienteId }, select: { id: true } });
  if (!paciente) return res.status(404).json({ error: 'Paciente no encontrado' });

  const turnos = await prisma.turno.findMany({
    where: { pacienteId: paciente.id },
    select: seleccionTurno,
    orderBy: { inicio: 'desc' },
  });
  res.json(turnos.map(darFormaTurno));
});

// ---------------------------------------------------------------
// PATCH /api/turnos/:id/cancelar → el dueño del turno, recepción o admin
// ---------------------------------------------------------------
router.patch('/:id/cancelar', async (req, res) => {
  const turno = await cargarTurnoModificable(req, res, 'cancelar');
  if (!turno) return;

  // Actualización CONDICIONAL: solo si sigue "reservado" en este instante.
  const { count } = await prisma.turno.updateMany({
    where: { id: turno.id, estado: 'reservado' },
    data: {
      estado: 'cancelado',
      ocupaHorario: null, // libera el horario
      canceladoEn: new Date(),
      canceladoPorId: req.usuario.id,
    },
  });
  if (count === 0) return res.status(409).json({ error: 'El turno ya había sido modificado' });

  const actualizado = await prisma.turno.findUnique({ where: { id: turno.id }, select: seleccionTurno });
  res.json(darFormaTurno(actualizado));
});

// ---------------------------------------------------------------
// PATCH /api/turnos/:id/reprogramar → mismo profesional y especialidad, otro horario
// Se cancela el turno viejo y se crea uno nuevo, TODO en una transacción:
// si el horario nuevo falla, el viejo vuelve a quedar como estaba.
// ---------------------------------------------------------------
router.patch('/:id/reprogramar', async (req, res) => {
  const resultado = esquemaReprogramacion.safeParse(req.body);
  if (!resultado.success) return responderDatosInvalidos(res, resultado);

  const turno = await cargarTurnoModificable(req, res, 'reprogramar');
  if (!turno) return;

  const verificacion = await verificarHorario({
    profesionalId: turno.profesionalId,
    especialidadId: turno.especialidadId,
    inicio: resultado.data.inicio,
    pacienteUsuarioId: turno.paciente.usuarioId,
  });
  if (verificacion.error) return res.status(verificacion.estado).json({ error: verificacion.error });
  const { horario } = verificacion;

  let nuevo;
  try {
    nuevo = await prisma.$transaction(async (tx) => {
      const { count } = await tx.turno.updateMany({
        where: { id: turno.id, estado: 'reservado' },
        data: { estado: 'cancelado', ocupaHorario: null, canceladoEn: new Date(), canceladoPorId: req.usuario.id },
      });
      if (count === 0) throw new ErrorTurnoModificado();

      return tx.turno.create({
        data: {
          pacienteId: turno.pacienteId,
          profesionalId: turno.profesionalId,
          especialidadId: turno.especialidadId,
          inicio: new Date(horario.inicio),
          fin: new Date(horario.fin),
          creadoPorId: req.usuario.id,
        },
        select: seleccionTurno,
      });
    });
  } catch (error) {
    if (error instanceof ErrorTurnoModificado) return res.status(409).json({ error: 'El turno ya había sido modificado' });
    if (error.code === 'P2002') {
      return res.status(409).json({ error: 'Ese horario acaba de ser reservado por otra persona. Elegí otro.' });
    }
    throw error;
  }

  const emailEstado = await enviarConfirmacionTurno(nuevo.id);
  res.json({ ...darFormaTurno(nuevo), emailEstado, reemplazaA: turno.id });
});


// ---------------------------------------------------------------
// GET /api/turnos/:id → un turno concreto (para la pantalla "Reprogramar")
// Lo puede ver el dueño del turno, recepción o admin.
// ---------------------------------------------------------------
router.get('/:id', async (req, res) => {
  const turno = await prisma.turno.findUnique({
    where: { id: req.params.id },
    select: {
      ...seleccionTurno,
      especialidadId: true,
      paciente: { select: { id: true, usuarioId: true, usuario: { select: { nombre: true } } } },
    },
  });
  if (!turno) return res.status(404).json({ error: 'Turno no encontrado' });

  const esSuTurno = turno.paciente.usuarioId === req.usuario.id;
  if (!esSuTurno && !esAdministrativo(req.usuario)) {
    return res.status(403).json({ error: 'No tenés permiso para ver este turno' });
  }

  res.json({
    ...darFormaTurno(turno),
    especialidadId: turno.especialidadId,
    paciente: { id: turno.paciente.id, nombre: turno.paciente.usuario.nombre },
  });
});




export default router;