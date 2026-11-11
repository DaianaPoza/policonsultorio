// Middleware de AUTORIZACIÓN por rol.
// Uso: requiereRol('recepcion', 'admin') → deja pasar si el usuario tiene AL MENOS uno.
// Debe ir DESPUÉS de requiereSesion (necesita req.usuario).
export function requiereRol(...rolesPermitidos) {
  return (req, res, next) => {
    const tienePermiso = req.usuario.roles.some((rol) => rolesPermitidos.includes(rol));

    if (!tienePermiso) {
      return res.status(403).json({ error: 'No tenés permiso para realizar esta acción' });
    }
    next();
  };
}