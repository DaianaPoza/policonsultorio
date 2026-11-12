import { pedirApi } from './api.js';

const codificar = encodeURIComponent;

// Profesional
export function obtenerHistoria(pacienteId) {
  return pedirApi(`/historias/${codificar(pacienteId)}`);
}
export function crearRegistro(pacienteId, datos) {
  return pedirApi(`/historias/${codificar(pacienteId)}/registros`, { method: 'POST', body: JSON.stringify(datos) });
}
export function editarRegistro(registroId, datos) {
  return pedirApi(`/historias/registros/${codificar(registroId)}`, { method: 'PATCH', body: JSON.stringify(datos) });
}
export function firmarRegistro(registroId) {
  return pedirApi(`/historias/registros/${codificar(registroId)}/firmar`, { method: 'POST' });
}
export function crearEnmienda(registroId, datos) {
  return pedirApi(`/historias/registros/${codificar(registroId)}/enmiendas`, { method: 'POST', body: JSON.stringify(datos) });
}
export function agregarDato(pacienteId, datos) {
  return pedirApi(`/historias/${codificar(pacienteId)}/datos`, { method: 'POST', body: JSON.stringify(datos) });
}
export function desactivarDato(datoId) {
  return pedirApi(`/historias/datos/${codificar(datoId)}/desactivar`, { method: 'PATCH' });
}

// Paciente (solo lectura)
export function obtenerMiHistoria() {
  return pedirApi('/historias/mia');
}