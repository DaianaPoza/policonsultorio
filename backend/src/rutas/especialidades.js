import { Router } from 'express';
import prisma from '../db.js';
import { requiereSesion } from '../middlewares/requiereSesion.js';

const router = Router();
router.use(requiereSesion);

// GET /api/especialidades → lista (cualquier usuario con sesión)
router.get('/', async (req, res) => {
  const especialidades = await prisma.especialidad.findMany({
    select: { id: true, nombre: true },
    orderBy: { nombre: 'asc' },
  });
  res.json(especialidades);
});

export default router;