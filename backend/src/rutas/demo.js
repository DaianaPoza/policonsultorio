// Modo demo: permite entrar con una cuenta ficticia por rol SIN que la contraseña viaje al navegador.
// Solo funciona si DEMO_HABILITADO=true en el .env. En un sistema real esto NO existe.
import { Router } from 'express';
import { z } from 'zod';
import { fromNodeHeaders } from 'better-auth/node';
import { auth } from '../auth.js';

const router = Router();

// Qué cuenta ficticia usa cada rol. Los emails no son secretos; la contraseña queda en el .env
const CUENTAS_DEMO = {
  paciente: 'ana@policonsultorio.test',
  profesional: 'bruno@policonsultorio.test',
  recepcion: 'rocio@policonsultorio.test',
  admin: 'alicia@policonsultorio.test',
};

const demoHabilitada = () => process.env.DEMO_HABILITADO === 'true' && Boolean(process.env.DEMO_CLAVE);

const esquemaDemo = z.object({
  rol: z.enum(Object.keys(CUENTAS_DEMO), 'Rol de demo inválido'),
});

// GET /api/demo → ¿está habilitado? (la portada decide si muestra los botones)
router.get('/', (req, res) => {
  res.json({ habilitado: demoHabilitada() });
});

// POST /api/demo/ingresar { rol } → inicia sesión como la cuenta ficticia de ese rol
router.post('/ingresar', async (req, res) => {
  if (!demoHabilitada()) return res.status(404).json({ error: 'El modo demo no está habilitado' });

  const resultado = esquemaDemo.safeParse(req.body);
  if (!resultado.success) return res.status(400).json({ error: resultado.error.issues[0].message });

  // Usamos el MISMO inicio de sesión de Better Auth (contraseña hasheada, sesión, cookie httpOnly).
  // asResponse: true devuelve la respuesta completa, para poder copiar la cookie de sesión.
  const respuesta = await auth.api.signInEmail({
    body: { email: CUENTAS_DEMO[resultado.data.rol], password: process.env.DEMO_CLAVE },
    headers: fromNodeHeaders(req.headers),
    asResponse: true,
  });
  if (!respuesta.ok) return res.status(503).json({ error: 'La cuenta de demo no está disponible en este momento' });

  res.setHeader('Set-Cookie', respuesta.headers.getSetCookie());
  res.json({ ok: true });
});

export default router;