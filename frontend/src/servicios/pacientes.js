import { pedirApi } from './api.js';

export function crearPaciente(datos) {
  return pedirApi('/pacientes', { method: 'POST', body: JSON.stringify(datos) });
}

export function listarPacientes() {
  return pedirApi('/pacientes');
}

export function obtenerMiFicha() {
  return pedirApi('/pacientes/yo');
}