// ¿El usuario tiene AL MENOS uno de estos roles?
// Solo se usa para decidir qué MOSTRAR. Los permisos reales los aplica el servidor.
export function tieneRol(usuario, ...roles) {
  return Boolean(usuario?.roles.some((rol) => roles.includes(rol)));
}