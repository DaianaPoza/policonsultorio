import { Router } from 'express';
import { z } from 'zod';
import prisma from '../db.js';
import { requiereSesion } from '../middlewares/requiereSesion.js';
import { requiereRol } from '../middlewares/requiereRol.js';
import { verificarAccesoCurso, esProfesionalDelCurso } from '../servicios/accesoCurso.js';

const router = Router();
router.use(requiereSesion);

function responderErrorValidacion(res, resultado) {
  return res.status(400).json({
    error: 'Datos inválidos',
    detalles: resultado.error.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message })),
  });
}

// Qué datos de una devolución devolvemos, y con qué forma
const seleccionDevolucion = {
  comentario: true,
  resultado: true,
  actualizadaEn: true,
  profesional: { select: { usuario: { select: { nombre: true } } } },
};

function darFormaDevolucion(d) {
  if (!d) return null;
  return {
    comentario: d.comentario,
    resultado: d.resultado,
    actualizadaEn: d.actualizadaEn,
    profesional: d.profesional.usuario.nombre,
  };
}

// =============================================================
// CATÁLOGO, "MIS CURSOS" Y "ASIGNADOS"
// =============================================================

// GET /api/cursos → cursos publicados (cualquier usuario con sesión)
router.get('/', async (req, res) => {
  const cursos = await prisma.curso.findMany({
    where: { estado: 'publicado' },
    select: {
      id: true,
      titulo: true,
      descripcion: true,
      precio: true,
      profesionales: { select: { profesional: { select: { usuario: { select: { nombre: true } } } } } },
    },
    orderBy: { titulo: 'asc' },
  });
  res.json(
    cursos.map((c) => ({
      id: c.id,
      titulo: c.titulo,
      descripcion: c.descripcion,
      precio: c.precio,
      profesionales: c.profesionales.map((p) => p.profesional.usuario.nombre),
    }))
  );
});

// GET /api/cursos/mios → mis inscripciones con estado y avance (paciente)
router.get('/mios', requiereRol('paciente'), async (req, res) => {
  const paciente = await prisma.paciente.findUnique({ where: { usuarioId: req.usuario.id }, select: { id: true } });
  if (!paciente) return res.json([]);

  const inscripciones = await prisma.inscripcion.findMany({
    where: { pacienteId: paciente.id, estado: { not: 'cancelada' } },
    select: { id: true, estado: true, curso: { select: { id: true, titulo: true, descripcion: true, precio: true } } },
    orderBy: { creadoEn: 'desc' },
  });

  const resultado = await Promise.all(
    inscripciones.map(async (i) => {
      const [totalClases, completadas] = await Promise.all([
        prisma.clase.count({ where: { modulo: { cursoId: i.curso.id } } }),
        prisma.progresoClase.count({ where: { pacienteId: paciente.id, clase: { modulo: { cursoId: i.curso.id } } } }),
      ]);
      return { inscripcionId: i.id, estado: i.estado, curso: i.curso, progreso: { completadas, totalClases } };
    })
  );
  res.json(resultado);
});

// GET /api/cursos/asignados → cursos de los que soy responsable (profesional)
router.get('/asignados', requiereRol('profesional'), async (req, res) => {
  const cursos = await prisma.curso.findMany({
    where: { profesionales: { some: { profesional: { usuarioId: req.usuario.id } } } },
    select: { id: true, titulo: true, estado: true, _count: { select: { inscripciones: true } } },
    orderBy: { titulo: 'asc' },
  });
  res.json(cursos.map((c) => ({ id: c.id, titulo: c.titulo, estado: c.estado, inscriptos: c._count.inscripciones })));
});

// =============================================================
// CLASES, ACTIVIDADES, ENTREGAS Y DEVOLUCIONES (antes de "/:cursoId")
// =============================================================

// GET /api/cursos/clases/:claseId → contenido de una clase (con mi entrega y su devolución)
router.get('/clases/:claseId', async (req, res) => {
  const clase = await prisma.clase.findUnique({
    where: { id: req.params.claseId },
    select: {
      id: true,
      titulo: true,
      contenido: true,
      videoUrl: true,
      modulo: { select: { titulo: true, cursoId: true, curso: { select: { titulo: true } } } },
      actividades: { select: { id: true, consigna: true, fechaLimite: true }, orderBy: { creadoEn: 'asc' } },
    },
  });
  if (!clase) return res.status(404).json({ error: 'Clase no encontrada' });

  // El acceso se verifica contra el curso AL QUE PERTENECE la clase en la base (no contra la URL)
  const acceso = await verificarAccesoCurso(req.usuario, clase.modulo.cursoId);
  if (!acceso.ok) return res.status(acceso.estado).json({ error: acceso.error });

  let entregas = [];
  let completada = false;
  if (acceso.pacienteId) {
    const [misEntregas, progreso] = await Promise.all([
      prisma.entrega.findMany({
        where: { pacienteId: acceso.pacienteId, actividadId: { in: clase.actividades.map((a) => a.id) } },
        select: {
          id: true,
          actividadId: true,
          respuesta: true,
          entregadaEn: true,
          actualizadaEn: true,
          devolucion: { select: seleccionDevolucion },
        },
      }),
      prisma.progresoClase.findUnique({
        where: { pacienteId_claseId: { pacienteId: acceso.pacienteId, claseId: clase.id } },
      }),
    ]);
    entregas = misEntregas;
    completada = Boolean(progreso);
  }

  res.json({
    id: clase.id,
    titulo: clase.titulo,
    contenido: clase.contenido,
    videoUrl: clase.videoUrl,
    curso: { id: clase.modulo.cursoId, titulo: clase.modulo.curso.titulo },
    modulo: clase.modulo.titulo,
    completada,
    actividades: clase.actividades.map((a) => {
      const entrega = entregas.find((e) => e.actividadId === a.id);
      return {
        ...a,
        miEntrega: entrega ? { ...entrega, devolucion: darFormaDevolucion(entrega.devolucion) } : null,
      };
    }),
  });
});

// POST /api/cursos/clases/:claseId/completar → marcar la clase como vista (paciente)
router.post('/clases/:claseId/completar', requiereRol('paciente'), async (req, res) => {
  const clase = await prisma.clase.findUnique({
    where: { id: req.params.claseId },
    select: { id: true, modulo: { select: { cursoId: true } } },
  });
  if (!clase) return res.status(404).json({ error: 'Clase no encontrada' });

  const acceso = await verificarAccesoCurso(req.usuario, clase.modulo.cursoId);
  if (!acceso.ok) return res.status(acceso.estado).json({ error: acceso.error });
  if (!acceso.pacienteId) return res.status(403).json({ error: 'Solo los pacientes inscriptos registran avance' });

  await prisma.progresoClase.upsert({
    where: { pacienteId_claseId: { pacienteId: acceso.pacienteId, claseId: clase.id } },
    update: {},
    create: { pacienteId: acceso.pacienteId, claseId: clase.id },
  });
  res.json({ claseId: clase.id, completada: true });
});

// POST /api/cursos/actividades/:actividadId/entregas → entregar (o reemplazar) mi respuesta
const esquemaEntrega = z.object({
  respuesta: z.string().trim().min(3, 'La respuesta es demasiado corta').max(5000),
});

router.post('/actividades/:actividadId/entregas', requiereRol('paciente'), async (req, res) => {
  const resultado = esquemaEntrega.safeParse(req.body);
  if (!resultado.success) return responderErrorValidacion(res, resultado);

  const actividad = await prisma.actividad.findUnique({
    where: { id: req.params.actividadId },
    select: { id: true, fechaLimite: true, clase: { select: { modulo: { select: { cursoId: true } } } } },
  });
  if (!actividad) return res.status(404).json({ error: 'Actividad no encontrada' });

  const acceso = await verificarAccesoCurso(req.usuario, actividad.clase.modulo.cursoId);
  if (!acceso.ok) return res.status(acceso.estado).json({ error: acceso.error });
  if (!acceso.pacienteId) return res.status(403).json({ error: 'Solo los pacientes inscriptos entregan actividades' });

  if (actividad.fechaLimite && actividad.fechaLimite < new Date()) {
    return res.status(409).json({ error: 'La fecha límite de esta actividad ya pasó' });
  }

  // Si la entrega ya fue APROBADA, queda cerrada
  const clave = { actividadId: actividad.id, pacienteId: acceso.pacienteId };
  const existente = await prisma.entrega.findUnique({
    where: { actividadId_pacienteId: clave },
    select: { devolucion: { select: { resultado: true } } },
  });
  if (existente?.devolucion?.resultado === 'aprobada') {
    return res.status(409).json({ error: 'Tu entrega ya fue aprobada y no se puede modificar' });
  }

  const entrega = await prisma.entrega.upsert({
    where: { actividadId_pacienteId: clave },
    update: { respuesta: resultado.data.respuesta },
    create: { ...clave, respuesta: resultado.data.respuesta },
    select: {
      id: true,
      actividadId: true,
      respuesta: true,
      entregadaEn: true,
      actualizadaEn: true,
      devolucion: { select: seleccionDevolucion },
    },
  });
  res.status(201).json({ ...entrega, devolucion: darFormaDevolucion(entrega.devolucion) });
});

// PUT /api/cursos/entregas/:entregaId/devolucion  { comentario, resultado } → corregir (profesional asignado)
const esquemaDevolucion = z.object({
  comentario: z.string().trim().min(3, 'El comentario es demasiado corto').max(5000),
  resultado: z.enum(['aprobada', 'rehacer'], 'Resultado inválido: aprobada o rehacer'),
});

router.put('/entregas/:entregaId/devolucion', requiereRol('profesional'), async (req, res) => {
  const datos = esquemaDevolucion.safeParse(req.body);
  if (!datos.success) return responderErrorValidacion(res, datos);

  const entrega = await prisma.entrega.findUnique({
    where: { id: req.params.entregaId },
    select: { id: true, actividad: { select: { clase: { select: { modulo: { select: { cursoId: true } } } } } } },
  });
  if (!entrega) return res.status(404).json({ error: 'Entrega no encontrada' });

  // Solo un profesional ASIGNADO al curso de esa entrega puede corregirla
  if (!(await esProfesionalDelCurso(req.usuario.id, entrega.actividad.clase.modulo.cursoId))) {
    return res.status(403).json({ error: 'No estás asignado/a al curso de esta entrega' });
  }

  const ficha = await prisma.profesional.findUnique({ where: { usuarioId: req.usuario.id }, select: { id: true } });

  // Una devolución por entrega: si ya existe, se actualiza (y queda registrado quién la escribió último)
  const devolucion = await prisma.devolucion.upsert({
    where: { entregaId: entrega.id },
    update: { ...datos.data, profesionalId: ficha.id },
    create: { ...datos.data, entregaId: entrega.id, profesionalId: ficha.id },
    select: seleccionDevolucion,
  });
  res.json(darFormaDevolucion(devolucion));
});

// =============================================================
// PAGOS (recepción y admin)
// =============================================================

const esquemaPago = z.object({
  monto: z.coerce.number().int('El monto debe ser un número entero de pesos').positive('El monto debe ser mayor a cero'),
  medio: z.enum(['efectivo', 'transferencia', 'tarjeta'], 'Medio de pago inválido'),
});

router.post('/inscripciones/:inscripcionId/pagos', requiereRol('recepcion', 'admin'), async (req, res) => {
  const datos = esquemaPago.safeParse(req.body);
  if (!datos.success) return responderErrorValidacion(res, datos);
  const { monto, medio } = datos.data;
  const inscripcionId = req.params.inscripcionId;

  const resultado = await prisma.$transaction(async (tx) => {
    const inscripcion = await tx.inscripcion.findUnique({
      where: { id: inscripcionId },
      select: { id: true, estado: true, curso: { select: { precio: true } } },
    });
    if (!inscripcion) return { ok: false, estado: 404, error: 'Inscripción no encontrada' };
    if (inscripcion.estado === 'cancelada') return { ok: false, estado: 409, error: 'La inscripción está cancelada' };

    await tx.pago.create({ data: { inscripcionId, monto, medio, registradoPorId: req.usuario.id } });

    const suma = await tx.pago.aggregate({ where: { inscripcionId }, _sum: { monto: true } });
    const totalPagado = suma._sum.monto ?? 0;
    const precio = inscripcion.curso.precio;

    let estado = inscripcion.estado;
    if (estado === 'pendiente_pago' && totalPagado >= precio) {
      await tx.inscripcion.update({ where: { id: inscripcionId }, data: { estado: 'activa' } });
      estado = 'activa';
    }
    return { ok: true, inscripcionId, estado, precio, totalPagado, saldo: Math.max(0, precio - totalPagado) };
  });

  if (!resultado.ok) return res.status(resultado.estado).json({ error: resultado.error });
  const { ok, ...respuesta } = resultado;
  res.status(201).json(respuesta);
});

// =============================================================
// UN CURSO CONCRETO
// =============================================================

// GET /api/cursos/:cursoId → estructura (paciente con inscripción activa, profesional asignado, admin)
router.get('/:cursoId', async (req, res) => {
  const acceso = await verificarAccesoCurso(req.usuario, req.params.cursoId);
  if (!acceso.ok) return res.status(acceso.estado).json({ error: acceso.error });

  const curso = await prisma.curso.findUnique({
    where: { id: req.params.cursoId },
    select: {
      id: true,
      titulo: true,
      descripcion: true,
      estado: true,
      modulos: {
        orderBy: { orden: 'asc' },
        select: {
          id: true,
          titulo: true,
          orden: true,
          clases: { orderBy: { orden: 'asc' }, select: { id: true, titulo: true, orden: true } },
        },
      },
    },
  });

  let completadas = [];
  if (acceso.pacienteId) {
    const progresos = await prisma.progresoClase.findMany({
      where: { pacienteId: acceso.pacienteId, clase: { modulo: { cursoId: curso.id } } },
      select: { claseId: true },
    });
    completadas = progresos.map((p) => p.claseId);
  }

  res.json({
    ...curso,
    modulos: curso.modulos.map((m) => ({
      ...m,
      clases: m.clases.map((c) => ({ ...c, completada: completadas.includes(c.id) })),
    })),
  });
});

// GET /api/cursos/:cursoId/entregas → entregas del curso con su devolución (profesionales asignados)
router.get('/:cursoId/entregas', requiereRol('profesional'), async (req, res) => {
  if (!(await esProfesionalDelCurso(req.usuario.id, req.params.cursoId))) {
    return res.status(403).json({ error: 'No estás asignado/a a este curso' });
  }

  const entregas = await prisma.entrega.findMany({
    where: { actividad: { clase: { modulo: { cursoId: req.params.cursoId } } } },
    select: {
      id: true,
      respuesta: true,
      entregadaEn: true,
      actualizadaEn: true,
      paciente: { select: { usuario: { select: { nombre: true } } } },
      actividad: { select: { consigna: true, clase: { select: { titulo: true } } } },
      devolucion: { select: seleccionDevolucion },
    },
    orderBy: { actualizadaEn: 'desc' },
  });

  res.json(
    entregas.map((e) => ({
      id: e.id,
      paciente: e.paciente.usuario.nombre,
      clase: e.actividad.clase.titulo,
      consigna: e.actividad.consigna,
      respuesta: e.respuesta,
      entregadaEn: e.entregadaEn,
      actualizadaEn: e.actualizadaEn,
      devolucion: darFormaDevolucion(e.devolucion),
    }))
  );
});

// GET /api/cursos/:cursoId/inscripciones → inscriptos y pagos (recepción y admin)
router.get('/:cursoId/inscripciones', requiereRol('recepcion', 'admin'), async (req, res) => {
  const inscripciones = await prisma.inscripcion.findMany({
    where: { cursoId: req.params.cursoId },
    select: {
      id: true,
      estado: true,
      creadoEn: true,
      paciente: { select: { id: true, dni: true, usuario: { select: { nombre: true } } } },
      pagos: { select: { monto: true } },
    },
    orderBy: { creadoEn: 'desc' },
  });

  res.json(
    inscripciones.map((i) => ({
      id: i.id,
      estado: i.estado,
      creadoEn: i.creadoEn,
      paciente: { id: i.paciente.id, nombre: i.paciente.usuario.nombre, dni: i.paciente.dni },
      totalPagado: i.pagos.reduce((suma, p) => suma + p.monto, 0),
    }))
  );
});

// POST /api/cursos/:cursoId/inscripciones  { pacienteId } → inscribir (recepción y admin)
const esquemaInscripcion = z.object({ pacienteId: z.string().min(1, 'Falta el paciente') });

router.post('/:cursoId/inscripciones', requiereRol('recepcion', 'admin'), async (req, res) => {
  const datos = esquemaInscripcion.safeParse(req.body);
  if (!datos.success) return responderErrorValidacion(res, datos);

  const curso = await prisma.curso.findUnique({ where: { id: req.params.cursoId }, select: { id: true, estado: true } });
  if (!curso) return res.status(404).json({ error: 'Curso no encontrado' });
  if (curso.estado !== 'publicado') return res.status(409).json({ error: 'Solo se puede inscribir en cursos publicados' });

  const paciente = await prisma.paciente.findUnique({ where: { id: datos.data.pacienteId }, select: { id: true } });
  if (!paciente) return res.status(404).json({ error: 'Paciente no encontrado' });

  try {
    const inscripcion = await prisma.inscripcion.create({
      data: { cursoId: curso.id, pacienteId: paciente.id, creadoPorId: req.usuario.id },
      select: { id: true, estado: true, creadoEn: true },
    });
    res.status(201).json(inscripcion);
  } catch (error) {
    if (error.code === 'P2002') return res.status(409).json({ error: 'El paciente ya está inscripto en este curso' });
    throw error;
  }
});

export default router;