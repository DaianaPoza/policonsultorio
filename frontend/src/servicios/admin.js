import { pedirApi } from './api.js';

const c = encodeURIComponent;
const conDatos = (method, datos) => ({ method, body: JSON.stringify(datos) });

export const listarCuentas = () => pedirApi('/admin/usuarios');
export const crearCuenta = (datos) => pedirApi('/admin/usuarios', conDatos('POST', datos));
export const cambiarRoles = (id, datos) => pedirApi(`/admin/usuarios/${c(id)}/roles`, conDatos('PUT', datos));
export const cambiarEstadoCuenta = (id, activo) => pedirApi(`/admin/usuarios/${c(id)}/estado`, conDatos('PATCH', { activo }));

// Todos los profesionales activos (sin filtrar por especialidad)
export const listarTodosLosProfesionales = () => pedirApi('/profesionales');