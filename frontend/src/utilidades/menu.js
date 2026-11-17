// Qué opciones del menú ve cada rol. Solo afecta la NAVEGACIÓN:
// los permisos reales los aplica el servidor.

export const NOMBRES_ROL = {
  paciente: 'Paciente',
  profesional: 'Profesional',
  recepcion: 'Recepción',
  admin: 'Administración',
};

export const PRIORIDAD_ROLES = ['profesional', 'recepcion', 'admin', 'paciente'];

export const MENU_POR_ROL = {
  paciente: [
    { a: '/turnos/nuevo', texto: 'Sacar turno' },
    { a: '/turnos/mios', texto: 'Mis turnos' },
    { a: '/cursos', texto: 'Mis cursos' },
    { a: '/biblioteca', texto: 'Biblioteca' },
    { a: '/mi-historia', texto: 'Mi historia' },
    { a: '/mis-datos', texto: 'Mis datos' },
        { a: '/mi-cuenta', texto: 'Mi cuenta' },
  ],
  profesional: [
    { a: '/agenda', texto: 'Mi agenda' },
        { a: '/disponibilidad', texto: 'Mi disponibilidad' },
    { a: '/cursos-a-cargo', texto: 'Cursos a cargo' },
     { a: '/gestion-cursos', texto: 'Editar cursos' },
    { a: '/contenidos', texto: 'Mis contenidos' },
    { a: '/pacientes/nuevo', texto: 'Nuevo paciente' },
        { a: '/mi-cuenta', texto: 'Mi cuenta' },
  ],
  recepcion: [
    { a: '/pacientes', texto: 'Pacientes' },
    { a: '/pacientes/nuevo', texto: 'Nuevo paciente' },
    { a: '/inscripciones', texto: 'Inscripciones' },
        { a: '/mi-cuenta', texto: 'Mi cuenta' },
  ],
  admin: [
        { a: '/admin/cuentas', texto: 'Cuentas' },
    { a: '/pacientes', texto: 'Pacientes' },
    { a: '/inscripciones', texto: 'Inscripciones' },
     { a: '/gestion-cursos', texto: 'Cursos' },
    { a: '/contenidos', texto: 'Contenidos' },
        { a: '/mi-cuenta', texto: 'Mi cuenta' },
  ],
};

export function rolPorDefecto(usuario) {
  return PRIORIDAD_ROLES.find((rol) => usuario?.roles.includes(rol)) ?? null;
}