import { Router } from 'express';

const router = Router();

// GET /api/salud → confirma que la API responde
router.get('/', (req, res) => {
  res.json({
    estado: 'ok',
    mensaje: 'API del policonsultorio funcionando',
    fecha: new Date().toISOString(),
  });
});

export default router;