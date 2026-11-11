// Middleware: se ejecuta ANTES de una ruta protegida.
// Si no hay sesión válida, corta el pedido con 401.
import { fromNodeHeaders } from 'better-auth/node';
import { auth } from '../auth.js';
import prisma from '../db.js';

export async function requiereSesion(req, res, next) {
  // Better Auth lee la cookie y busca la sesión en la base
  const datos = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });

  if (!datos) {
    return res.status(401).json({ error: 'Necesitás iniciar sesión' });
  }

  // Traemos el usuario con sus roles desde NUESTRA base (no confiamos en el navegador)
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

  if (!usuario || !usuario.activo) {
    return res.status(403).json({ error: 'La cuenta está desactivada' });
  }

  // Dejamos los datos disponibles para la ruta que sigue
  req.usuario = {
    id: usuario.id,
    nombre: usuario.nombre,
    email: usuario.email,
    roles: usuario.roles.map((r) => r.rol.nombre),
  };

  next();
}