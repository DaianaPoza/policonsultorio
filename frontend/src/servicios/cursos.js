import { pedirApi } from './api.js';

const codificar = encodeURIComponent;

// Catálogo y cursos
export function listarCatalogo() {
  return pedirApi('/cursos');
}
export function listarMisCursos() {
  return pedirApi('/cursos/mios');
}
export function listarCursosAsignados() {
  return pedirApi('/cursos/asignados');
}
export function obtenerCurso(cursoId) {
  return pedirApi(`/cursos/${codificar(cursoId)}`);
}

// Clases y entregas
export function obtenerClase(claseId) {
  return pedirApi(`/cursos/clases/${codificar(claseId)}`);
}
export function completarClase(claseId) {
  return pedirApi(`/cursos/clases/${codificar(claseId)}/completar`, { method: 'POST' });
}
export function entregarActividad(actividadId, respuesta) {
  return pedirApi(`/cursos/actividades/${codificar(actividadId)}/entregas`, {
    method: 'POST',
    body: JSON.stringify({ respuesta }),
  });
}
export function listarEntregasCurso(cursoId) {
  return pedirApi(`/cursos/${codificar(cursoId)}/entregas`);
}

// Inscripciones y pagos (recepción y admin)
export function listarInscripciones(cursoId) {
  return pedirApi(`/cursos/${codificar(cursoId)}/inscripciones`);
}
export function inscribirPaciente(cursoId, pacienteId) {
  return pedirApi(`/cursos/${codificar(cursoId)}/inscripciones`, {
    method: 'POST',
    body: JSON.stringify({ pacienteId }),
  });
}
export function registrarPago(inscripcionId, monto, medio) {
  return pedirApi(`/cursos/inscripciones/${codificar(inscripcionId)}/pagos`, {
    method: 'POST',
    body: JSON.stringify({ monto, medio }),
  });
}



export function guardarDevolucion(entregaId, comentario, resultado) {
  return pedirApi(`/cursos/entregas/${codificar(entregaId)}/devolucion`, {
    method: 'PUT',
    body: JSON.stringify({ comentario, resultado }),
  });
}