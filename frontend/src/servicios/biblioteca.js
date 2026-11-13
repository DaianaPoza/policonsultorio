import { pedirApi } from './api.js';

const codificar = encodeURIComponent;

// Lectura (con o sin sesión)
export function listarBiblioteca(busqueda = '') {
  return pedirApi(`/biblioteca${busqueda ? `?q=${codificar(busqueda)}` : ''}`);
}
export function obtenerContenido(id) {
  return pedirApi(`/biblioteca/${codificar(id)}`);
}

// Gestión (profesional autor y admin)
export function listarMisContenidos() {
  return pedirApi('/biblioteca/gestion');
}
export function crearContenido(datos) {
  return pedirApi('/biblioteca/gestion', { method: 'POST', body: JSON.stringify(datos) });
}
export function editarContenido(id, datos) {
  return pedirApi(`/biblioteca/gestion/${codificar(id)}`, { method: 'PUT', body: JSON.stringify(datos) });
}
export function cambiarEstadoContenido(id, estado) {
  return pedirApi(`/biblioteca/gestion/${codificar(id)}/estado`, {
    method: 'PATCH',
    body: JSON.stringify({ estado }),
  });
}