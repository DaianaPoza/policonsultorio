import { Router } from 'express';
import { z } from 'zod';
import prisma from '../db.js';
import { requiereSesion } from '../middlewares/requiereSesion.js';
import { requiereRol } from '../middlewares/requiereRol.js';
import { puedeLeerHistoria } from '../servicios/accesoHistoria.js';
import { registrarAuditoria } from '../servicios/auditoria.js';

const router = Router();
router.use(requiereSesion);

// ===================== utilidades =====================

function responderErrorValidacion(res, resultado) {
  return res.status(400).json({
    error: 'Datos inválidos',
    detalles: resultado.error.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message })),
  });
}

async function obtenerFichaProfesional(usuarioId) {
  return prisma.profesional.findUnique({ where: { usuarioId }, select: { id: true } });
}

// Una historia por paciente: se crea la primera vez que se necesita
async function obtenerOCrearHistoria(pacienteId) {
  return prisma.historiaClinica.upsert({ where: { pacienteId }, update: {}, create: { pacienteId } });
}

const textoOpcional = z.string().trim().max(5000).optional();

const esquemaRegistro = z.object({
  motivo: z.string().trim().min(3, 'El motivo de consulta es obligatorio').max(500),
  antecedentes: textoOpcional,
  evolucion: z.string().trim().min(3, 'La evolución es obligatoria').max(10000),
  indicaciones: textoOpcional,
  turnoId: z.string().min(1).optional(),
});

const esquemaEnmienda = esquemaRegistro.omit({ turnoId: true });
const esquemaEdicion = esquemaEnmienda.partial(); // todos los campos opcionales

const esquemaDato = z.object({
  tipo: z.enum(['alergia', 'medicacion', 'antecedente'], 'Tipo inválido: alergia, medicacion o antecedente'),
  descripcion: z.string().trim().min(2, 'La descripción es demasiado corta').max(500),
});

const seleccionRegistro = {
  id: true,
  motivo: true,
  antecedentes: true,
  evolucion: true,
  indicaciones: true,
  estado: true,
  creadoEn: true,
  actualizadoEn: true,
  firmadoEn: true,
  enmiendaDeId: true,
  turnoId: true,
  profesional: { select: { id: true, matricula: true, usuario: { select: { nombre: true } } } },
};

function darFormaRegistro(r) {
  return {
    ...r,
    profesional: { id: r.profesional.id, nombre: r.profesional.usuario.nombre, matricula: r.profesional.matricula },
  };
}

// Cuando una actualización condicional no modificó nada, explicamos el motivo
async function explicarRechazo(res, registroId, profesionalId) {
  const registro = await prisma.registroClinico.findUnique({
    where: { id: registroId },
    select: { profesionalId: true, estado: true },
  });
  if (!registro) return res.status(404).json({ error: 'Registro no encontrado' });
  if (registro.profesionalId !== profesionalId) {
    return res.status(403).json({ error: 'Solo el autor puede modificar o firmar este registro' });
  }
  return res.status(409).json({
    error: 'El registro está firmado y no se puede modificar. Para corregirlo, agregá una enmienda.',
  });
}

// =============================================================
// PACIENTE: su propia historia (rutas "/mia", van ANTES de "/:pacienteId")
// =============================================================

// GET /api/historias/mia → mis datos relevantes + fecha, profesional e indicaciones de consultas firmadas
router.get('/mia', requiereRol('paciente'), async (req, res) => {
  const paciente = await prisma.paciente.findUnique({ where: { usuarioId: req.usuario.id }, select: { id: true } });
  if (!paciente) return res.status(404).json({ error: 'No hay ficha de paciente asociada a tu cuenta' });

  const historia = await obtenerOCrearHistoria(paciente.id);

  const [datos, registros] = await Promise.all([
    prisma.datoRelevante.findMany({
      where: { historiaId: historia.id, activo: true },
      select: { id: true, tipo: true, descripcion: true, origen: true, creadoEn: true },
      orderBy: { creadoEn: 'desc' },
    }),
    prisma.registroClinico.findMany({
      where: { historiaId: historia.id, estado: 'firmado' }, // nunca borradores
      select: {
        id: true,
        creadoEn: true,
        indicaciones: true, // solo indicaciones: la evolución NO se muestra en esta versión
        enmiendaDeId: true,
        profesional: { select: { usuario: { select: { nombre: true } } } },
      },
      orderBy: { creadoEn: 'desc' },
    }),
  ]);

  res.json({
    datos,
    consultas: registros.map((r) => ({
      id: r.id,
      fecha: r.creadoEn,
      profesional: r.profesional.usuario.nombre,
      indicaciones: r.indicaciones,
      esEnmienda: Boolean(r.enmiendaDeId),
    })),
  });
});

// POST /api/historias/mia/datos → el paciente declara una alergia, medicación o antecedente
router.post('/mia/datos', requiereRol('paciente'), async (req, res) => {
  const resultado = esquemaDato.safeParse(req.body);
  if (!resultado.success) return responderErrorValidacion(res, resultado);

  const paciente = await prisma.paciente.findUnique({ where: { usuarioId: req.usuario.id }, select: { id: true } });
  if (!paciente) return res.status(404).json({ error: 'No hay ficha de paciente asociada a tu cuenta' });

  const historia = await obtenerOCrearHistoria(paciente.id);
  const dato = await prisma.datoRelevante.create({
    data: { ...resultado.data, historiaId: historia.id, origen: 'paciente', cargadoPorId: req.usuario.id },
    select: { id: true, tipo: true, descripcion: true, origen: true, creadoEn: true },
  });

  await registrarAuditoria({
    usuarioId: req.usuario.id, accion: 'agregar_dato', entidad: 'dato_relevante', entidadId: dato.id, pacienteId: paciente.id,
  });
  res.status(201).json(dato);
});

// PATCH /api/historias/mia/datos/:datoId/desactivar → quitar un dato que YO declaré
router.patch('/mia/datos/:datoId/desactivar', requiereRol('paciente'), async (req, res) => {
  // Condición completa en la base: el dato es mío, lo declaré yo y sigue activo
  const { count } = await prisma.datoRelevante.updateMany({
    where: {
      id: req.params.datoId,
      origen: 'paciente',
      activo: true,
      historia: { paciente: { usuarioId: req.usuario.id } },
    },
    data: { activo: false },
  });
  if (count === 0) return res.status(404).json({ error: 'Dato no encontrado' });

  await registrarAuditoria({
    usuarioId: req.usuario.id, accion: 'desactivar_dato', entidad: 'dato_relevante', entidadId: req.params.datoId,
  });
  res.json({ id: req.params.datoId, activo: false });
});

// =============================================================
// PROFESIONAL: registros (rutas "/registros/...", también antes de "/:pacienteId")
// =============================================================

// PATCH /api/historias/registros/:registroId → editar MI borrador
router.patch('/registros/:registroId', requiereRol('profesional'), async (req, res) => {
  const ficha = await obtenerFichaProfesional(req.usuario.id);
  if (!ficha) return res.status(403).json({ error: 'Tu cuenta no tiene ficha de profesional' });

  const resultado = esquemaEdicion.safeParse(req.body);
  if (!resultado.success) return responderErrorValidacion(res, resultado);
  if (Object.keys(resultado.data).length === 0) {
    return res.status(400).json({ error: 'No hay cambios para guardar' });
  }

  // Solo si SOY el autor y SIGUE en borrador. Si está firmado, no se toca nada.
  const { count } = await prisma.registroClinico.updateMany({
    where: { id: req.params.registroId, profesionalId: ficha.id, estado: 'borrador' },
    data: resultado.data,
  });
  if (count === 0) return explicarRechazo(res, req.params.registroId, ficha.id);

  const registro = await prisma.registroClinico.findUnique({
    where: { id: req.params.registroId },
    select: { ...seleccionRegistro, historia: { select: { pacienteId: true } } },
  });
  await registrarAuditoria({
    usuarioId: req.usuario.id, accion: 'editar_borrador', entidad: 'registro_clinico', entidadId: registro.id,
    pacienteId: registro.historia.pacienteId, detalle: { campos: Object.keys(resultado.data) }, // qué campos, no su contenido
  });
  const { historia, ...datosRegistro } = registro;
  res.json(darFormaRegistro(datosRegistro));
});

// POST /api/historias/registros/:registroId/firmar → firmar MI borrador
router.post('/registros/:registroId/firmar', requiereRol('profesional'), async (req, res) => {
  const ficha = await obtenerFichaProfesional(req.usuario.id);
  if (!ficha) return res.status(403).json({ error: 'Tu cuenta no tiene ficha de profesional' });

  const { count } = await prisma.registroClinico.updateMany({
    where: { id: req.params.registroId, profesionalId: ficha.id, estado: 'borrador' },
    data: { estado: 'firmado', firmadoEn: new Date() },
  });
  if (count === 0) return explicarRechazo(res, req.params.registroId, ficha.id);

  const registro = await prisma.registroClinico.findUnique({
    where: { id: req.params.registroId },
    select: { ...seleccionRegistro, historia: { select: { pacienteId: true } } },
  });
  await registrarAuditoria({
    usuarioId: req.usuario.id, accion: 'firmar_registro', entidad: 'registro_clinico', entidadId: registro.id,
    pacienteId: registro.historia.pacienteId,
  });
  const { historia, ...datosRegistro } = registro;
  res.json(darFormaRegistro(datosRegistro));
});

// POST /api/historias/registros/:registroId/enmiendas → corregir un registro FIRMADO (de cualquier profesional)
router.post('/registros/:registroId/enmiendas', requiereRol('profesional'), async (req, res) => {
  const ficha = await obtenerFichaProfesional(req.usuario.id);
  if (!ficha) return res.status(403).json({ error: 'Tu cuenta no tiene ficha de profesional' });

  const original = await prisma.registroClinico.findUnique({
    where: { id: req.params.registroId },
    select: { id: true, estado: true, historiaId: true, historia: { select: { pacienteId: true } } },
  });
  if (!original) return res.status(404).json({ error: 'Registro no encontrado' });

  if (!(await puedeLeerHistoria(req.usuario, original.historia.pacienteId))) {
    return res.status(403).json({ error: 'No tenés permiso sobre esta historia clínica' });
  }
  if (original.estado !== 'firmado') {
    return res.status(409).json({ error: 'Solo se enmiendan registros firmados. Un borrador lo edita su autor.' });
  }

  const resultado = esquemaEnmienda.safeParse(req.body);
  if (!resultado.success) return responderErrorValidacion(res, resultado);

  // La enmienda es un registro NUEVO, de quien la escribe, vinculado al original (que no cambia)
  const enmienda = await prisma.registroClinico.create({
    data: { ...resultado.data, historiaId: original.historiaId, profesionalId: ficha.id, enmiendaDeId: original.id },
    select: seleccionRegistro,
  });
  await registrarAuditoria({
    usuarioId: req.usuario.id, accion: 'crear_enmienda', entidad: 'registro_clinico', entidadId: enmienda.id,
    pacienteId: original.historia.pacienteId, detalle: { enmiendaDe: original.id },
  });
  res.status(201).json(darFormaRegistro(enmienda));
});

// =============================================================
// PROFESIONAL: historia de un paciente
// =============================================================

// GET /api/historias/:pacienteId → la historia completa (firmados de todos + MIS borradores)
router.get('/:pacienteId', requiereRol('profesional'), async (req, res) => {
  const ficha = await obtenerFichaProfesional(req.usuario.id);
  // Importante: sin este control, ficha.id sería undefined, y en Prisma un filtro
  // con undefined significa "sin filtro" → se verían los borradores de TODOS.
  if (!ficha) return res.status(403).json({ error: 'Tu cuenta no tiene ficha de profesional' });

  const paciente = await prisma.paciente.findUnique({
    where: { id: req.params.pacienteId },
    select: { id: true, dni: true, fechaNacimiento: true, usuario: { select: { nombre: true } } },
  });
  if (!paciente) return res.status(404).json({ error: 'Paciente no encontrado' });

  if (!(await puedeLeerHistoria(req.usuario, paciente.id))) {
    return res.status(403).json({ error: 'No tenés permiso para ver esta historia clínica' });
  }

  const historia = await obtenerOCrearHistoria(paciente.id);

  const [datos, registros] = await Promise.all([
    prisma.datoRelevante.findMany({
      where: { historiaId: historia.id, activo: true },
      select: {
        id: true, tipo: true, descripcion: true, origen: true, creadoEn: true,
        cargadoPor: { select: { nombre: true } },
      },
      orderBy: { creadoEn: 'desc' },
    }),
    prisma.registroClinico.findMany({
      where: {
        historiaId: historia.id,
        OR: [{ estado: 'firmado' }, { profesionalId: ficha.id }], // firmados de todos + mis borradores
      },
      select: seleccionRegistro,
      orderBy: { creadoEn: 'desc' },
    }),
  ]);

  // Auditoría de LECTURA: queda registrado aunque solo haya mirado
  await registrarAuditoria({
    usuarioId: req.usuario.id, accion: 'ver_historia', entidad: 'historia_clinica', entidadId: historia.id,
    pacienteId: paciente.id,
  });

  res.json({
    historiaId: historia.id,
    paciente: {
      id: paciente.id,
      nombre: paciente.usuario.nombre,
      dni: paciente.dni,
      fechaNacimiento: paciente.fechaNacimiento,
    },
    datos: datos.map((d) => ({ ...d, cargadoPor: d.cargadoPor.nombre })),
    registros: registros.map(darFormaRegistro),
  });
});

// POST /api/historias/:pacienteId/registros → nuevo registro (queda en BORRADOR)
router.post('/:pacienteId/registros', requiereRol('profesional'), async (req, res) => {
  const ficha = await obtenerFichaProfesional(req.usuario.id);
  if (!ficha) return res.status(403).json({ error: 'Tu cuenta no tiene ficha de profesional' });

  const paciente = await prisma.paciente.findUnique({ where: { id: req.params.pacienteId }, select: { id: true } });
  if (!paciente) return res.status(404).json({ error: 'Paciente no encontrado' });
  if (!(await puedeLeerHistoria(req.usuario, paciente.id))) {
    return res.status(403).json({ error: 'No tenés permiso sobre esta historia clínica' });
  }

  const resultado = esquemaRegistro.safeParse(req.body);
  if (!resultado.success) return responderErrorValidacion(res, resultado);
  const { turnoId, ...contenido } = resultado.data;

  // Si se vincula a un turno: tiene que ser de ESTE paciente, de MI agenda y no cancelado
  if (turnoId) {
    const turno = await prisma.turno.findUnique({
      where: { id: turnoId },
      select: { pacienteId: true, profesionalId: true, estado: true },
    });
    if (!turno || turno.pacienteId !== paciente.id || turno.profesionalId !== ficha.id || turno.estado === 'cancelado') {
      return res.status(400).json({ error: 'El turno no corresponde a este paciente o a tu agenda' });
    }
  }

  const historia = await obtenerOCrearHistoria(paciente.id);
  let registro;
  try {
    registro = await prisma.registroClinico.create({
      data: { ...contenido, turnoId, historiaId: historia.id, profesionalId: ficha.id },
      select: seleccionRegistro,
    });
  } catch (error) {
    if (error.code === 'P2002') return res.status(409).json({ error: 'Ese turno ya tiene un registro clínico' });
    throw error;
  }

  await registrarAuditoria({
    usuarioId: req.usuario.id, accion: 'crear_registro', entidad: 'registro_clinico', entidadId: registro.id,
    pacienteId: paciente.id,
  });
  res.status(201).json(darFormaRegistro(registro));
});

// POST /api/historias/:pacienteId/datos → el profesional registra un dato relevante
router.post('/:pacienteId/datos', requiereRol('profesional'), async (req, res) => {
  const paciente = await prisma.paciente.findUnique({ where: { id: req.params.pacienteId }, select: { id: true } });
  if (!paciente) return res.status(404).json({ error: 'Paciente no encontrado' });
  if (!(await puedeLeerHistoria(req.usuario, paciente.id))) {
    return res.status(403).json({ error: 'No tenés permiso sobre esta historia clínica' });
  }

  const resultado = esquemaDato.safeParse(req.body);
  if (!resultado.success) return responderErrorValidacion(res, resultado);

  const historia = await obtenerOCrearHistoria(paciente.id);
  const dato = await prisma.datoRelevante.create({
    data: { ...resultado.data, historiaId: historia.id, origen: 'profesional', cargadoPorId: req.usuario.id },
    select: { id: true, tipo: true, descripcion: true, origen: true, creadoEn: true },
  });

  await registrarAuditoria({
    usuarioId: req.usuario.id, accion: 'agregar_dato', entidad: 'dato_relevante', entidadId: dato.id, pacienteId: paciente.id,
  });
  res.status(201).json(dato);
});

export default router;