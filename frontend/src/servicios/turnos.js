import { pedirApi } from './api.js';

const c = encodeURIComponent;

// pacienteId es opcional: solo lo mandan recepción y admin
export function reservarTurno({ pacienteId, profesionalId, especialidadId, inicio }) {
  return pedirApi('/turnos', {
    method: 'POST',
    body: JSON.stringify({ pacienteId, profesionalId, especialidadId, inicio }),
  });
}

export function listarMisTurnos() {
  return pedirApi('/turnos/mios');
}

export function listarTurnosDePaciente(pacienteId) {
  return pedirApi(`/turnos/paciente/${c(pacienteId)}`);
}

export function obtenerTurno(id) {
  return pedirApi(`/turnos/${c(id)}`);
}

export function cancelarTurno(id) {
  return pedirApi(`/turnos/${c(id)}/cancelar`, { method: 'PATCH' });
}

export function reprogramarTurno(id, inicio) {
  return pedirApi(`/turnos/${c(id)}/reprogramar`, { method: 'PATCH', body: JSON.stringify({ inicio }) });
}