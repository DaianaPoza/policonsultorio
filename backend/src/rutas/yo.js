import { Router } from 'express';
import { requiereSesion } from '../middlewares/requiereSesion.js';

const router = Router();

// GET /api/yo → quién soy y qué roles tengo (solo con sesión)
router.get('/', requiereSesion, (req, res) => {
  res.json(req.usuario);
});

export default router;