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

const esquemaReserva = z.object({
  profesionalId: z.string().min(1, 'Falta el profesional'),
  especialidadId: z.coerce.number().int().positive('Especialidad inválida'),
  inicio: z.iso.datetime('Horario inválido'),
});

// ---------------------------------------------------------------
// POST /api/turnos → el paciente reserva un turno PARA SÍ MISMO
// ---------------------------------------------------------------
router.post('/', requiereRol('paciente'), async (req, res) => {
  const resultado = esquemaReserva.safeParse(req.body);
  if (!resultado.success) {
    return res.status(400).json({
      error: 'Datos inválidos',
      detalles: resultado.error.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message })),
    });
  }
  const { profesionalId, especialidadId, inicio } = resultado.data;

  // 1. El paciente sale de la SESIÓN, nunca del cuerpo del pedido
  const paciente = await prisma.paciente.findUnique({ where: { usuarioId: req.usuario.id } });
  if (!paciente) return res.status(403).json({ error: 'Tu cuenta no tiene ficha de paciente' });

  // 2. Recalculamos la agenda en el servidor: no confiamos en lo que mostró el navegador
  const instante = new Date(inicio);
  const agenda = await calcularAgenda(profesionalId, fechaArgentinaDe(instante));
  if (agenda.error) return res.status(agenda.estado).json({ error: agenda.error });
  const { profesional, horarios } = agenda;

  // 3. Reglas del negocio
  if (profesional.usuarioId === req.usuario.id) {
    return res.status(400).json({ error: 'No podés reservar un turno con vos mismo/a' });
  }
  if (!profesional.especialidades.some((e) => e.especialidadId === especialidadId)) {
    return res.status(400).json({ error: 'El profesional no atiende esa especialidad' });
  }

  const horario = horarios.find((h) => h.inicio === instante.toISOString());
  if (!horario) {
    return res.status(400).json({ error: 'Ese horario no corresponde a la agenda del profesional' });
  }
  if (!horario.libre) {
    return res.status(409).json({ error: 'Ese horario ya fue reservado. Elegí otro.' });
  }

    // 4. Guardar. Si otro pedido ganó en el último milisegundo, la BASE lo rechaza (P2002)
  let turno;
  try {
    turno = await prisma.turno.create({
      data: {
        pacienteId: paciente.id,
        profesionalId,
        especialidadId,
        inicio: new Date(horario.inicio),
        fin: new Date(horario.fin),
        creadoPorId: req.usuario.id,
      },
      select: seleccionTurno,
    });
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json({ error: 'Ese horario acaba de ser reservado por otra persona. Elegí otro.' });
    }
    throw error;
  }

  // 5. El turno YA está guardado. El correo es un paso aparte: si falla, el turno se conserva.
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
// PATCH /api/turnos/:id/cancelar → el dueño del turno, recepción o admin
// ---------------------------------------------------------------
router.patch('/:id/cancelar', async (req, res) => {
  const turno = await prisma.turno.findUnique({
    where: { id: req.params.id },
    select: { id: true, estado: true, inicio: true, paciente: { select: { usuarioId: true } } },
  });
  if (!turno) return res.status(404).json({ error: 'Turno no encontrado' });

  const esSuTurno = turno.paciente.usuarioId === req.usuario.id;
  const esRecepcionOAdmin = req.usuario.roles.some((r) => ['recepcion', 'admin'].includes(r));
  if (!esSuTurno && !esRecepcionOAdmin) {
    return res.status(403).json({ error: 'No tenés permiso para cancelar este turno' });
  }

  if (turno.estado !== 'reservado') {
    return res.status(409).json({ error: 'Solo se pueden cancelar turnos en estado reservado' });
  }
  if (turno.inicio <= new Date()) {
    return res.status(409).json({ error: 'No se puede cancelar un turno que ya comenzó o pasó' });
  }

  // Actualización CONDICIONAL: solo si sigue "reservado" en este instante.
  // Si dos personas cancelan a la vez, una actualiza 1 fila y la otra 0.
  const { count } = await prisma.turno.updateMany({
    where: { id: turno.id, estado: 'reservado' },
    data: {
      estado: 'cancelado',
      ocupaHorario: null, // libera el horario
      canceladoEn: new Date(),
      canceladoPorId: req.usuario.id,
    },
  });
  if (count === 0) {
    return res.status(409).json({ error: 'El turno ya había sido modificado' });
  }

  const actualizado = await prisma.turno.findUnique({ where: { id: turno.id }, select: seleccionTurno });
  res.json(darFormaTurno(actualizado));
});

export default router;