// Middleware: si hay sesión, deja req.usuario cargado; si no, req.usuario = null.
// Nunca corta el pedido: la ruta decide qué mostrar en cada caso.
import { leerSesion } from './requiereSesion.js';

export async function sesionOpcional(req, res, next) {
  const { usuario } = await leerSesion(req);
  req.usuario = usuario;
  next();
}