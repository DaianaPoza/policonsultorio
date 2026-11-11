import { Router } from 'express';
import prisma from '../db.js';

const router = Router();

// GET /api/salud → confirma que la API responde y que la base está conectada
router.get('/', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      estado: 'ok',
      mensaje: 'API y base de datos funcionando',
      fecha: new Date().toISOString(),
    });
  } catch (error) {
    // El detalle técnico queda en la terminal; al usuario le damos un mensaje claro
    console.error('Error de base de datos:', error.message);
    res.status(503).json({
      estado: 'error',
      error: 'La API funciona, pero no puede conectarse a la base de datos',
    });
  }
});

export default router;