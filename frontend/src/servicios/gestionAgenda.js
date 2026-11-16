import { pedirApi } from './api.js';

const c = encodeURIComponent;
const conDatos = (method, datos) => ({ method, body: JSON.stringify(datos) });
const base = (profesionalId) => `/gestion-agenda/${c(profesionalId)}`;

export const obtenerMiAgenda = () => pedirApi('/gestion-agenda/mia');

export const obtenerDisponibilidad = (profesionalId) => pedirApi(`${base(profesionalId)}/disponibilidad`);
export const guardarDisponibilidad = (profesionalId, bloques) =>
  pedirApi(`${base(profesionalId)}/disponibilidad`, conDatos('PUT', { bloques }));

export const listarBloqueos = (profesionalId) => pedirApi(`${base(profesionalId)}/bloqueos`);
export const crearBloqueo = (profesionalId, datos) => pedirApi(`${base(profesionalId)}/bloqueos`, conDatos('POST', datos));
export const eliminarBloqueo = (profesionalId, bloqueoId) =>
  pedirApi(`${base(profesionalId)}/bloqueos/${c(bloqueoId)}`, { method: 'DELETE' });