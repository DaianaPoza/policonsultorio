import { pedirApi } from './api.js';

export function obtenerMiAgenda(desde, hasta) {
  return pedirApi(`/agenda?desde=${encodeURIComponent(desde)}&hasta=${encodeURIComponent(hasta)}`);
}

export function cambiarEstadoTurno(id, estado) {
  return pedirApi(`/agenda/turnos/${encodeURIComponent(id)}/estado`, {
    method: 'PATCH',
    body: JSON.stringify({ estado }),
  });
}