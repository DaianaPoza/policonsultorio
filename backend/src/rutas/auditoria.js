import { Router } from 'express';
import { z } from 'zod';
import prisma from '../db.js';
import { requiereSesion } from '../middlewares/requiereSesion.js';
import { requiereRol } from '../middlewares/requiereRol.js';

const router = Router();
router.use(requiereSesion, requiereRol('admin'));

// GET /api/auditoria?pacienteId=... → quién accedió a qué. SIN contenido clínico.
router.get('/', async (req, res) => {
  const filtro = z.object({ pacienteId: z.string().min(1).optional() }).safeParse(req.query);
  if (!filtro.success) return res.status(400).json({ error: 'Filtro inválido' });
  const { pacienteId } = filtro.data;

  const eventos = await prisma.auditoria.findMany({
    where: { ...(pacienteId && { pacienteId }) },
    select: {
      id: true,
      accion: true,
      entidad: true,
      entidadId: true,
      pacienteId: true,
      creadoEn: true,
      usuario: { select: { nombre: true, email: true } },
    },
    orderBy: { creadoEn: 'desc' },
    take: 200,
  });
  res.json(eventos);
});

export default router;