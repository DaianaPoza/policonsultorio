import { Router } from 'express';
import { z } from 'zod';
import prisma from '../db.js';
import { requiereSesion } from '../middlewares/requiereSesion.js';
import { sesionOpcional } from '../middlewares/sesionOpcional.js';
import { requiereRol } from '../middlewares/requiereRol.js';

const router = Router();

function responderErrorValidacion(res, resultado) {
  return res.status(400).json({
    error: 'Datos inválidos',
    detalles: resultado.error.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message })),
  });
}

const seleccionContenido = {
  id: true,
  titulo: true,
  resumen: true,
  tipo: true,
  visibilidad: true,
  estado: true,
  publicadoEn: true,
  actualizadoEn: true,
  autorId: true,
  autor: { select: { usuario: { select: { nombre: true } } } },
};

function darForma({ autor, ...resto }) {
  return { ...resto, autor: autor.usuario.nombre };
}

async function obtenerFichaProfesional(usuarioId) {
  return prisma.profesional.findUnique({ where: { usuarioId }, select: { id: true } });
}

// Puede editar o cambiar el estado: el AUTOR del contenido, o administración
async function puedeGestionar(usuario, contenido) {
  if (usuario.roles.includes('admin')) return true;
  if (!usuario.roles.includes('profesional')) return false;
  const ficha = await obtenerFichaProfesional(usuario.id);
  return Boolean(ficha) && ficha.id === contenido.autorId;
}

const esquemaContenido = z
  .object({
    titulo: z.string().trim().min(3, 'El título es demasiado corto').max(150),
    resumen: z.string().trim().min(10, 'El resumen es demasiado corto').max(300),
    cuerpo: z.string().trim().min(20, 'El texto es demasiado corto').max(20000),
    tipo: z.enum(['articulo', 'video'], 'Tipo inválido'),
    videoUrl: z
      .string()
      .trim()
      .regex(/^https:\/\/\S+$/, 'El enlace debe empezar con https://')
      .nullable()
      .optional(),
    visibilidad: z.enum(['publica', 'pacientes'], 'Visibilidad inválida'),
  })
  .refine((d) => d.tipo !== 'video' || d.videoUrl, {
    message: 'Un contenido de tipo video necesita el enlace',
    path: ['videoUrl'],
  });

// =============================================================
// GESTIÓN (profesional autor y admin). Va antes de "/:id".
// =============================================================

// GET /api/biblioteca/gestion → mis contenidos (admin: todos), en cualquier estado
router.get('/gestion', requiereSesion, requiereRol('profesional', 'admin'), async (req, res) => {
  let where = {};
  if (!req.usuario.roles.includes('admin')) {
    const ficha = await obtenerFichaProfesional(req.usuario.id);
    if (!ficha) return res.status(403).json({ error: 'Tu cuenta no tiene ficha de profesional' });
    where = { autorId: ficha.id };
  }
  const contenidos = await prisma.contenido.findMany({
    where,
    select: seleccionContenido,
    orderBy: { actualizadoEn: 'desc' },
  });
  res.json(contenidos.map(darForma));
});

// POST /api/biblioteca/gestion → nuevo contenido (siempre nace como BORRADOR)
router.post('/gestion', requiereSesion, requiereRol('profesional'), async (req, res) => {
  const resultado = esquemaContenido.safeParse(req.body);
  if (!resultado.success) return responderErrorValidacion(res, resultado);

  const ficha = await obtenerFichaProfesional(req.usuario.id);
  if (!ficha) return res.status(403).json({ error: 'Tu cuenta no tiene ficha de profesional' });

  const contenido = await prisma.contenido.create({
    data: { ...resultado.data, autorId: ficha.id, estado: 'borrador' },
    select: seleccionContenido,
  });
  res.status(201).json(darForma(contenido));
});

// PUT /api/biblioteca/gestion/:id → editar (se envían todos los campos)
router.put('/gestion/:id', requiereSesion, requiereRol('profesional', 'admin'), async (req, res) => {
  const resultado = esquemaContenido.safeParse(req.body);
  if (!resultado.success) return responderErrorValidacion(res, resultado);

  const contenido = await prisma.contenido.findUnique({
    where: { id: req.params.id },
    select: { id: true, autorId: true },
  });
  if (!contenido) return res.status(404).json({ error: 'Contenido no encontrado' });
  if (!(await puedeGestionar(req.usuario, contenido))) {
    return res.status(403).json({ error: 'Solo el autor o administración pueden editar este contenido' });
  }

  const actualizado = await prisma.contenido.update({
    where: { id: contenido.id },
    data: { ...resultado.data, videoUrl: resultado.data.videoUrl ?? null },
    select: seleccionContenido,
  });
  res.json(darForma(actualizado));
});

// PATCH /api/biblioteca/gestion/:id/estado  { estado } → publicar, pasar a borrador o archivar
const esquemaEstado = z.object({
  estado: z.enum(['borrador', 'publicado', 'archivado'], 'Estado inválido'),
});

router.patch('/gestion/:id/estado', requiereSesion, requiereRol('profesional', 'admin'), async (req, res) => {
  const resultado = esquemaEstado.safeParse(req.body);
  if (!resultado.success) return responderErrorValidacion(res, resultado);
  const { estado } = resultado.data;

  const contenido = await prisma.contenido.findUnique({
    where: { id: req.params.id },
    select: { id: true, autorId: true, publicadoEn: true },
  });
  if (!contenido) return res.status(404).json({ error: 'Contenido no encontrado' });
  if (!(await puedeGestionar(req.usuario, contenido))) {
    return res.status(403).json({ error: 'Solo el autor o administración pueden cambiar el estado' });
  }

  const actualizado = await prisma.contenido.update({
    where: { id: contenido.id },
    data: {
      estado,
      // La primera vez que se publica, guardamos la fecha de publicación
      ...(estado === 'publicado' && !contenido.publicadoEn && { publicadoEn: new Date() }),
    },
    select: seleccionContenido,
  });
  res.json(darForma(actualizado));
});

// =============================================================
// LECTURA (con o sin sesión)
// =============================================================

// GET /api/biblioteca?q=texto → contenidos publicados. Sin sesión: solo los públicos.
const esquemaBusqueda = z.object({ q: z.string().trim().max(100).optional() });

router.get('/', sesionOpcional, async (req, res) => {
  const busqueda = esquemaBusqueda.safeParse(req.query);
  if (!busqueda.success) return res.status(400).json({ error: 'Búsqueda inválida' });
  const { q } = busqueda.data;

  const contenidos = await prisma.contenido.findMany({
    where: {
      estado: 'publicado',
      ...(!req.usuario && { visibilidad: 'publica' }), // ← la regla clave
      ...(q && {
        OR: [
          { titulo: { contains: q, mode: 'insensitive' } },
          { resumen: { contains: q, mode: 'insensitive' } },
        ],
      }),
    },
    select: seleccionContenido,
    orderBy: { publicadoEn: 'desc' },
  });
  res.json(contenidos.map(darForma));
});

// GET /api/biblioteca/:id → un contenido
router.get('/:id', sesionOpcional, async (req, res) => {
  const contenido = await prisma.contenido.findUnique({
    where: { id: req.params.id },
    select: { ...seleccionContenido, cuerpo: true, videoUrl: true },
  });
  if (!contenido) return res.status(404).json({ error: 'Contenido no encontrado' });

  if (contenido.estado !== 'publicado') {
    // Borradores y archivados: solo su autor o admin. Para el resto, "no existe".
    if (!req.usuario || !(await puedeGestionar(req.usuario, contenido))) {
      return res.status(404).json({ error: 'Contenido no encontrado' });
    }
  } else if (contenido.visibilidad === 'pacientes' && !req.usuario) {
    return res.status(401).json({ error: 'Este contenido es solo para pacientes. Iniciá sesión para verlo.' });
  }

  res.json(darForma(contenido));
});

export default router;