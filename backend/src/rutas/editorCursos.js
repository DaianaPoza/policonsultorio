import { Router } from 'express';
import { z } from 'zod';
import prisma from '../db.js';
import { requiereSesion } from '../middlewares/requiereSesion.js';
import { requiereRol } from '../middlewares/requiereRol.js';
import { esProfesionalDelCurso } from '../servicios/accesoCurso.js';

import { instanteArgentina } from '../servicios/horarios.js';
import { registrarAuditoria } from '../servicios/auditoria.js';


const router = Router();
router.use(requiereSesion, requiereRol('profesional', 'admin'));

function responderErrorValidacion(res, resultado) {
  return res.status(400).json({
    error: 'Datos inválidos',
    detalles: resultado.error.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message })),
  });
}

// ===================== permisos =====================

async function puedeEditarCurso(usuario, cursoId) {
  if (usuario.roles.includes('admin')) return true;
  return esProfesionalDelCurso(usuario.id, cursoId);
}

// Responde 404 o 403 si corresponde. Devuelve true solo si está autorizado.
async function autorizar(req, res, cursoId) {
  if (!cursoId) {
    res.status(404).json({ error: 'No encontrado' });
    return false;
  }
  if (!(await puedeEditarCurso(req.usuario, cursoId))) {
    res.status(403).json({ error: 'No sos responsable de este curso' });
    return false;
  }
  return true;
}

// Averiguar a qué curso pertenece cada cosa (desde la BASE, nunca desde la URL)
async function cursoDeModulo(moduloId) {
  const m = await prisma.modulo.findUnique({ where: { id: moduloId }, select: { cursoId: true } });
  return m?.cursoId;
}
async function cursoDeClase(claseId) {
  const c = await prisma.clase.findUnique({ where: { id: claseId }, select: { modulo: { select: { cursoId: true } } } });
  return c?.modulo.cursoId;
}
async function cursoDeActividad(actividadId) {
  const a = await prisma.actividad.findUnique({
    where: { id: actividadId },
    select: { clase: { select: { modulo: { select: { cursoId: true } } } } },
  });
  return a?.clase.modulo.cursoId;
}

// ===================== estructura completa =====================

async function obtenerEstructura(cursoId) {
  return prisma.curso.findUnique({
    where: { id: cursoId },
    select: {
      id: true,
      titulo: true,
      descripcion: true,
      precio: true,
      estado: true,
           profesionales: { select: { profesional: { select: { id: true, usuario: { select: { nombre: true } } } } } },
      _count: { select: { inscripciones: true } },
      modulos: {
        orderBy: { orden: 'asc' },
        select: {
          id: true,
          titulo: true,
          orden: true,
          clases: {
            orderBy: { orden: 'asc' },
            select: {
              id: true,
              titulo: true,
              orden: true,
              contenido: true,
              videoUrl: true,
              actividades: {
                orderBy: { creadoEn: 'asc' },
                select: { id: true, consigna: true, fechaLimite: true, _count: { select: { entregas: true } } },
              },
            },
          },
        },
      },
    },
  });
}

// Toda operación del editor responde con el curso completo actualizado
async function responderEstructura(res, cursoId, estado = 200) {
  const curso = await obtenerEstructura(cursoId);
  if (!curso) return res.status(404).json({ error: 'Curso no encontrado' });
  const { _count, profesionales, modulos, ...resto } = curso;
  res.status(estado).json({
    ...resto,
    profesionales: profesionales.map((p) => p.profesional.usuario.nombre),
        responsables: profesionales.map((p) => ({ id: p.profesional.id, nombre: p.profesional.usuario.nombre })),
    inscriptos: _count.inscripciones,
    modulos: modulos.map((m) => ({
      ...m,
      clases: m.clases.map((c) => ({
        ...c,
        actividades: c.actividades.map(({ _count: conteo, ...a }) => ({ ...a, entregas: conteo.entregas })),
      })),
    })),
  });
}

// Intercambia el "orden" de un elemento con su vecino (arriba o abajo), dentro de una transacción
async function intercambiarOrden(delegado, elemento, filtroHermanos, direccion) {
  const vecino = await delegado.findFirst({
    where: { ...filtroHermanos, orden: direccion === 'arriba' ? { lt: elemento.orden } : { gt: elemento.orden } },
    orderBy: { orden: direccion === 'arriba' ? 'desc' : 'asc' },
  });
  if (!vecino) return; // ya está en el borde
  await delegado.update({ where: { id: elemento.id }, data: { orden: vecino.orden } });
  await delegado.update({ where: { id: vecino.id }, data: { orden: elemento.orden } });
}

// Errores de clave foránea: la base no permite borrar algo que otras filas referencian.
// P2003/P2014 son los códigos de Prisma; 23001/23503 son los de PostgreSQL (RESTRICT / NO ACTION).
function esErrorDeReferencia(error) {
  const mensaje = String(error.message ?? '');
  return ['P2003', 'P2014'].includes(error.code) || mensaje.includes('23001') || mensaje.includes('23503');
}

// ===================== esquemas de validación =====================

const esquemaCurso = z.object({
  titulo: z.string().trim().min(3, 'El título es demasiado corto').max(150),
  descripcion: z.string().trim().min(10, 'La descripción es demasiado corta').max(1000),
  precio: z.coerce
    .number()
    .int('El precio debe ser un número entero de pesos')
    .min(0, 'El precio no puede ser negativo')
    .max(10_000_000),
});

const esquemaTitulo = z.object({
  titulo: z.string().trim().min(2, 'El título es demasiado corto').max(150),
});

const esquemaClase = z.object({
  titulo: z.string().trim().min(2, 'El título es demasiado corto').max(150),
  contenido: z.string().trim().max(20000),
  videoUrl: z.string().trim().regex(/^https:\/\/\S+$/, 'El enlace debe empezar con https://').nullable().optional(),
});

const esquemaActividad = z.object({
  consigna: z.string().trim().min(5, 'La consigna es demasiado corta').max(2000),
  fechaLimite: z.iso.date('Fecha inválida (AAAA-MM-DD)').nullable().optional(),
});

const esquemaDireccion = z.object({ direccion: z.enum(['arriba', 'abajo'], 'Dirección inválida') });
const esquemaEstado = z.object({ estado: z.enum(['borrador', 'publicado', 'archivado'], 'Estado inválido') });

// La fecha límite vence al final de ese día, en hora de Argentina
const aFechaLimite = (fecha) => (fecha ? instanteArgentina(fecha, '23:59') : null);

// =============================================================
// MÓDULOS (rutas específicas primero)
// =============================================================

router.put('/modulos/:moduloId', async (req, res) => {
  const cursoId = await cursoDeModulo(req.params.moduloId);
  if (!(await autorizar(req, res, cursoId))) return;
  const datos = esquemaTitulo.safeParse(req.body);
  if (!datos.success) return responderErrorValidacion(res, datos);

  await prisma.modulo.update({ where: { id: req.params.moduloId }, data: datos.data });
  await responderEstructura(res, cursoId);
});

router.post('/modulos/:moduloId/mover', async (req, res) => {
  const cursoId = await cursoDeModulo(req.params.moduloId);
  if (!(await autorizar(req, res, cursoId))) return;
  const datos = esquemaDireccion.safeParse(req.body);
  if (!datos.success) return responderErrorValidacion(res, datos);

  await prisma.$transaction(async (tx) => {
    const modulo = await tx.modulo.findUnique({ where: { id: req.params.moduloId } });
    await intercambiarOrden(tx.modulo, modulo, { cursoId }, datos.data.direccion);
  });
  await responderEstructura(res, cursoId);
});

router.delete('/modulos/:moduloId', async (req, res) => {
  const cursoId = await cursoDeModulo(req.params.moduloId);
  if (!(await autorizar(req, res, cursoId))) return;

  const clases = await prisma.clase.count({ where: { moduloId: req.params.moduloId } });
  if (clases > 0) return res.status(409).json({ error: 'Eliminá o mové primero sus clases' });

  await prisma.modulo.delete({ where: { id: req.params.moduloId } });
  await responderEstructura(res, cursoId);
});

// POST /modulos/:moduloId/clases → nueva clase (solo con título; el contenido se edita después)
router.post('/modulos/:moduloId/clases', async (req, res) => {
  const cursoId = await cursoDeModulo(req.params.moduloId);
  if (!(await autorizar(req, res, cursoId))) return;
  const datos = esquemaTitulo.safeParse(req.body);
  if (!datos.success) return responderErrorValidacion(res, datos);

  const maximo = await prisma.clase.aggregate({ where: { moduloId: req.params.moduloId }, _max: { orden: true } });
  await prisma.clase.create({
    data: { moduloId: req.params.moduloId, titulo: datos.data.titulo, contenido: '', orden: (maximo._max.orden ?? 0) + 1 },
  });
  await responderEstructura(res, cursoId, 201);
});

// =============================================================
// CLASES
// =============================================================

router.put('/clases/:claseId', async (req, res) => {
  const cursoId = await cursoDeClase(req.params.claseId);
  if (!(await autorizar(req, res, cursoId))) return;
  const datos = esquemaClase.safeParse(req.body);
  if (!datos.success) return responderErrorValidacion(res, datos);

  await prisma.clase.update({
    where: { id: req.params.claseId },
    data: { ...datos.data, videoUrl: datos.data.videoUrl ?? null },
  });
  await responderEstructura(res, cursoId);
});

router.post('/clases/:claseId/mover', async (req, res) => {
  const cursoId = await cursoDeClase(req.params.claseId);
  if (!(await autorizar(req, res, cursoId))) return;
  const datos = esquemaDireccion.safeParse(req.body);
  if (!datos.success) return responderErrorValidacion(res, datos);

  await prisma.$transaction(async (tx) => {
    const clase = await tx.clase.findUnique({ where: { id: req.params.claseId } });
    await intercambiarOrden(tx.clase, clase, { moduloId: clase.moduloId }, datos.data.direccion);
  });
  await responderEstructura(res, cursoId);
});

router.delete('/clases/:claseId', async (req, res) => {
  const cursoId = await cursoDeClase(req.params.claseId);
  if (!(await autorizar(req, res, cursoId))) return;

  // Verificamos ANTES de borrar: si hay entregas, no se puede
  const entregas = await prisma.entrega.count({ where: { actividad: { claseId: req.params.claseId } } });
  if (entregas > 0) {
    return res.status(409).json({ error: 'La clase tiene entregas de pacientes: no se puede eliminar' });
  }

  try {
    await prisma.clase.delete({ where: { id: req.params.claseId } });
  } catch (error) {
    // Segunda línea de defensa: si justo llegó una entrega, la base igual rechaza el borrado
    if (esErrorDeReferencia(error)) {
      return res.status(409).json({ error: 'La clase tiene entregas de pacientes: no se puede eliminar' });
    }
    throw error;
  }
  await responderEstructura(res, cursoId);
});

router.post('/clases/:claseId/actividades', async (req, res) => {
  const cursoId = await cursoDeClase(req.params.claseId);
  if (!(await autorizar(req, res, cursoId))) return;
  const datos = esquemaActividad.safeParse(req.body);
  if (!datos.success) return responderErrorValidacion(res, datos);

  await prisma.actividad.create({
    data: { claseId: req.params.claseId, consigna: datos.data.consigna, fechaLimite: aFechaLimite(datos.data.fechaLimite) },
  });
  await responderEstructura(res, cursoId, 201);
});

// =============================================================
// ACTIVIDADES
// =============================================================

router.put('/actividades/:actividadId', async (req, res) => {
  const cursoId = await cursoDeActividad(req.params.actividadId);
  if (!(await autorizar(req, res, cursoId))) return;
  const datos = esquemaActividad.safeParse(req.body);
  if (!datos.success) return responderErrorValidacion(res, datos);

  await prisma.actividad.update({
    where: { id: req.params.actividadId },
    data: { consigna: datos.data.consigna, fechaLimite: aFechaLimite(datos.data.fechaLimite) },
  });
  await responderEstructura(res, cursoId);
});

router.delete('/actividades/:actividadId', async (req, res) => {
  const cursoId = await cursoDeActividad(req.params.actividadId);
  if (!(await autorizar(req, res, cursoId))) return;

  const entregas = await prisma.entrega.count({ where: { actividadId: req.params.actividadId } });
  if (entregas > 0) {
    return res.status(409).json({ error: 'La actividad ya tiene entregas de pacientes: no se puede eliminar' });
  }

  try {
    await prisma.actividad.delete({ where: { id: req.params.actividadId } });
  } catch (error) {
    if (esErrorDeReferencia(error)) {
      return res.status(409).json({ error: 'La actividad ya tiene entregas de pacientes: no se puede eliminar' });
    }
    throw error;
  }
  await responderEstructura(res, cursoId);
});

// =============================================================
// CURSOS
// =============================================================

// GET /api/editor-cursos → cursos que puedo editar (admin: todos)
router.get('/', async (req, res) => {
  const where = req.usuario.roles.includes('admin')
    ? {}
    : { profesionales: { some: { profesional: { usuarioId: req.usuario.id } } } };

  const cursos = await prisma.curso.findMany({
    where,
    select: { id: true, titulo: true, estado: true, precio: true, _count: { select: { inscripciones: true, modulos: true } } },
    orderBy: { titulo: 'asc' },
  });
  res.json(
    cursos.map((c) => ({
      id: c.id,
      titulo: c.titulo,
      estado: c.estado,
      precio: c.precio,
      inscriptos: c._count.inscripciones,
      modulos: c._count.modulos,
    }))
  );
});




// Para que admin elija responsables
const esquemaResponsables = z.object({
  profesionalIds: z.array(z.string().min(1)).min(1, 'Elegí al menos un profesional responsable'),
});

// Devuelve los ids sin repetir si TODOS son profesionales activos con rol profesional; si no, null
async function validarProfesionales(ids) {
  const unicos = [...new Set(ids)];
  const encontrados = await prisma.profesional.count({
    where: { id: { in: unicos }, usuario: { activo: true, roles: { some: { rol: { nombre: 'profesional' } } } } },
  });
  return encontrados === unicos.length ? unicos : null;
}

// POST /api/editor-cursos → nuevo curso en BORRADOR
//   · Profesional: queda como responsable quien lo crea.
//   · Admin (sin ficha de profesional): indica los responsables en "profesionalIds".
router.post('/', async (req, res) => {
  const datos = esquemaCurso.safeParse(req.body);
  if (!datos.success) return responderErrorValidacion(res, datos);

  let responsables;
  if (req.usuario.roles.includes('profesional')) {
    const ficha = await prisma.profesional.findUnique({ where: { usuarioId: req.usuario.id }, select: { id: true } });
    if (!ficha) return res.status(403).json({ error: 'Tu cuenta no tiene ficha de profesional' });
    responsables = [ficha.id];
  } else {
    const elegidos = esquemaResponsables.safeParse(req.body);
    if (!elegidos.success) return responderErrorValidacion(res, elegidos);
    responsables = await validarProfesionales(elegidos.data.profesionalIds);
    if (!responsables) return res.status(400).json({ error: 'Algún profesional no existe o no está activo' });
  }

  const curso = await prisma.curso.create({
    data: {
      ...datos.data,
      estado: 'borrador',
      profesionales: { create: responsables.map((profesionalId) => ({ profesionalId })) },
    },
    select: { id: true },
  });
  await responderEstructura(res, curso.id, 201);
});

// PUT /api/editor-cursos/:cursoId/profesionales → cambiar responsables (solo admin)
router.put('/:cursoId/profesionales', requiereRol('admin'), async (req, res) => {
  const curso = await prisma.curso.findUnique({ where: { id: req.params.cursoId }, select: { id: true } });
  if (!curso) return res.status(404).json({ error: 'Curso no encontrado' });

  const elegidos = esquemaResponsables.safeParse(req.body);
  if (!elegidos.success) return responderErrorValidacion(res, elegidos);
  const ids = await validarProfesionales(elegidos.data.profesionalIds);
  if (!ids) return res.status(400).json({ error: 'Algún profesional no existe o no está activo' });

  await prisma.$transaction([
    prisma.cursoProfesional.deleteMany({ where: { cursoId: curso.id } }),
    prisma.cursoProfesional.createMany({ data: ids.map((profesionalId) => ({ cursoId: curso.id, profesionalId })) }),
  ]);

  await registrarAuditoria({
    usuarioId: req.usuario.id,
    accion: 'asignar_responsables',
    entidad: 'curso',
    entidadId: curso.id,
    detalle: { profesionalIds: ids },
  });
  await responderEstructura(res, curso.id);
});

// GET /api/editor-cursos/:cursoId → estructura completa para editar
router.get('/:cursoId', async (req, res) => {
  if (!(await autorizar(req, res, req.params.cursoId))) return;
  await responderEstructura(res, req.params.cursoId);
});

// PUT /api/editor-cursos/:cursoId → título, descripción y precio
router.put('/:cursoId', async (req, res) => {
  if (!(await autorizar(req, res, req.params.cursoId))) return;
  const datos = esquemaCurso.safeParse(req.body);
  if (!datos.success) return responderErrorValidacion(res, datos);

  await prisma.curso.update({ where: { id: req.params.cursoId }, data: datos.data });
  await responderEstructura(res, req.params.cursoId);
});

// PATCH /api/editor-cursos/:cursoId/estado → borrador / publicado / archivado
router.patch('/:cursoId/estado', async (req, res) => {
  if (!(await autorizar(req, res, req.params.cursoId))) return;
  const datos = esquemaEstado.safeParse(req.body);
  if (!datos.success) return responderErrorValidacion(res, datos);

  if (datos.data.estado === 'publicado') {
    const clases = await prisma.clase.count({ where: { modulo: { cursoId: req.params.cursoId } } });
    if (clases === 0) return res.status(409).json({ error: 'Agregá al menos una clase antes de publicar' });
  }

  await prisma.curso.update({ where: { id: req.params.cursoId }, data: { estado: datos.data.estado } });
  await responderEstructura(res, req.params.cursoId);
});







// POST /api/editor-cursos/:cursoId/modulos → nuevo módulo al final
router.post('/:cursoId/modulos', async (req, res) => {
  if (!(await autorizar(req, res, req.params.cursoId))) return;
  const datos = esquemaTitulo.safeParse(req.body);
  if (!datos.success) return responderErrorValidacion(res, datos);

  const maximo = await prisma.modulo.aggregate({ where: { cursoId: req.params.cursoId }, _max: { orden: true } });
  await prisma.modulo.create({
    data: { cursoId: req.params.cursoId, titulo: datos.data.titulo, orden: (maximo._max.orden ?? 0) + 1 },
  });
  await responderEstructura(res, req.params.cursoId, 201);
});

export default router;