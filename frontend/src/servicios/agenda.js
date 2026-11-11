import { pedirApi } from './api.js';

export function listarEspecialidades() {
  return pedirApi('/especialidades');
}

export function listarProfesionales(especialidadId) {
  return pedirApi(`/profesionales?especialidadId=${encodeURIComponent(especialidadId)}`);
}

export function obtenerHorarios(profesionalId, fecha) {
  return pedirApi(
    `/profesionales/${encodeURIComponent(profesionalId)}/horarios?fecha=${encodeURIComponent(fecha)}`
  );
}