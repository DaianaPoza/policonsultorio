import { pedirApi } from './api.js';

const c = encodeURIComponent;

export function crearPaciente(datos) {
  return pedirApi('/pacientes', { method: 'POST', body: JSON.stringify(datos) });
}

export function listarPacientes() {
  return pedirApi('/pacientes');
}

export function obtenerMiFicha() {
  return pedirApi('/pacientes/yo');
}

export function obtenerPaciente(id) {
  return pedirApi(`/pacientes/${c(id)}`);
}

export function editarPaciente(id, datos) {
  return pedirApi(`/pacientes/${c(id)}`, { method: 'PUT', body: JSON.stringify(datos) });
}