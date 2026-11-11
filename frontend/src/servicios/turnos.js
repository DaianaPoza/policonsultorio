import { pedirApi } from './api.js';

export function reservarTurno({ profesionalId, especialidadId, inicio }) {
  return pedirApi('/turnos', {
    method: 'POST',
    body: JSON.stringify({ profesionalId, especialidadId, inicio }),
  });
}

export function listarMisTurnos() {
  return pedirApi('/turnos/mios');
}

export function cancelarTurno(id) {
  return pedirApi(`/turnos/${encodeURIComponent(id)}/cancelar`, { method: 'PATCH' });
}