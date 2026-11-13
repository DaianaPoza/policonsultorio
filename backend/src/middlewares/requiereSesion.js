// Lectura de la sesión y middleware que la EXIGE.
import { fromNodeHeaders } from 'better-auth/node';
import { auth } from '../auth.js';
import prisma from '../db.js';

// Lee la cookie y devuelve { usuario, inactivo }. No responde nada por sí sola.
export async function leerSesion(req) {
  const datos = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
  if (!datos) return { usuario: null, inactivo: false };

  const usuario = await prisma.usuario.findUnique({
    where: { id: datos.user.id },
    select: {
      id: true,
      nombre: true,
      email: true,
      activo: true,
      roles: { select: { rol: { select: { nombre: true } } } },
    },
  });
  if (!usuario || !usuario.activo) return { usuario: null, inactivo: true };

  return {
    usuario: {
      id: usuario.id,
      nombre: usuario.nombre,
      email: usuario.email,
      roles: usuario.roles.map((r) => r.rol.nombre),
    },
    inactivo: false,
  };
}

// Middleware: si no hay sesión válida, corta con 401 (o 403 si la cuenta está desactivada)
export async function requiereSesion(req, res, next) {
  const { usuario, inactivo } = await leerSesion(req);
  if (inactivo) return res.status(403).json({ error: 'La cuenta está desactivada' });
  if (!usuario) return res.status(401).json({ error: 'Necesitás iniciar sesión' });
  req.usuario = usuario;
  next();
}