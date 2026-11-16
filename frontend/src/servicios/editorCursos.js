import { pedirApi } from './api.js';

const c = encodeURIComponent;
const enviar = (metodo, datos) => ({ method: metodo, body: datos ? JSON.stringify(datos) : undefined });

// Cursos
export const listarCursosEditables = () => pedirApi('/editor-cursos');
export const crearCurso = (datos) => pedirApi('/editor-cursos', enviar('POST', datos));
export const obtenerEstructuraCurso = (id) => pedirApi(`/editor-cursos/${c(id)}`);
export const editarDatosCurso = (id, datos) => pedirApi(`/editor-cursos/${c(id)}`, enviar('PUT', datos));
export const cambiarEstadoCurso = (id, estado) => pedirApi(`/editor-cursos/${c(id)}/estado`, enviar('PATCH', { estado }));
export const asignarResponsables = (id, profesionalIds) => pedirApi(`/editor-cursos/${c(id)}/profesionales`, enviar('PUT', { profesionalIds }));


// Módulos
export const agregarModulo = (cursoId, titulo) => pedirApi(`/editor-cursos/${c(cursoId)}/modulos`, enviar('POST', { titulo }));
export const renombrarModulo = (id, titulo) => pedirApi(`/editor-cursos/modulos/${c(id)}`, enviar('PUT', { titulo }));
export const moverModulo = (id, direccion) => pedirApi(`/editor-cursos/modulos/${c(id)}/mover`, enviar('POST', { direccion }));
export const eliminarModulo = (id) => pedirApi(`/editor-cursos/modulos/${c(id)}`, enviar('DELETE'));

// Clases
export const agregarClase = (moduloId, titulo) => pedirApi(`/editor-cursos/modulos/${c(moduloId)}/clases`, enviar('POST', { titulo }));
export const editarClase = (id, datos) => pedirApi(`/editor-cursos/clases/${c(id)}`, enviar('PUT', datos));
export const moverClase = (id, direccion) => pedirApi(`/editor-cursos/clases/${c(id)}/mover`, enviar('POST', { direccion }));
export const eliminarClase = (id) => pedirApi(`/editor-cursos/clases/${c(id)}`, enviar('DELETE'));

// Actividades
export const agregarActividad = (claseId, datos) => pedirApi(`/editor-cursos/clases/${c(claseId)}/actividades`, enviar('POST', datos));
export const editarActividad = (id, datos) => pedirApi(`/editor-cursos/actividades/${c(id)}`, enviar('PUT', datos));
export const eliminarActividad = (id) => pedirApi(`/editor-cursos/actividades/${c(id)}`, enviar('DELETE'));