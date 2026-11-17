// Qué opciones del menú ve cada rol. Solo afecta la NAVEGACIÓN:
// los permisos reales los aplica el servidor.
// Cada opción tiene un ícono y un "área" (color): turnos, cursos, salud o gestión.
// La misma lista arma el menú lateral y las tarjetas de acceso de "Mi panel".
import {
  BookOpen,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  ClipboardList,
  FileText,
  GraduationCap,
  HeartPulse,
  Settings,
  SquarePen,
  UserPlus,
  UserRound,
  Users,
  Wallet,
} from 'lucide-react';

export const NOMBRES_ROL = {
  paciente: 'Paciente',
  profesional: 'Profesional',
  recepcion: 'Recepción',
  admin: 'Administración',
};

export const PRIORIDAD_ROLES = ['profesional', 'recepcion', 'admin', 'paciente'];

const MI_CUENTA = { a: '/mi-cuenta', texto: 'Mi cuenta', icono: Settings, area: 'gestion', descripcion: 'Contraseña y sesiones abiertas.' };

export const MENU_POR_ROL = {
  paciente: [
    { a: '/turnos/nuevo', texto: 'Sacar turno', icono: CalendarPlus, area: 'turnos', descripcion: 'Elegí profesional, día y horario.' },
    { a: '/turnos/mios', texto: 'Mis turnos', icono: CalendarDays, area: 'turnos', descripcion: 'Reprogramá o cancelá tus turnos.' },
    { a: '/cursos', texto: 'Mis cursos', icono: GraduationCap, area: 'cursos', descripcion: 'Clases, actividades y devoluciones.' },
    { a: '/biblioteca', texto: 'Biblioteca', icono: BookOpen, area: 'cursos', descripcion: 'Artículos y videos sobre salud.' },
    { a: '/mi-historia', texto: 'Mi historia', icono: HeartPulse, area: 'salud', descripcion: 'Consultas, alergias y medicación.' },
    { a: '/mis-datos', texto: 'Mis datos', icono: UserRound, area: 'gestion', descripcion: 'Tus datos de contacto.' },
    MI_CUENTA,
  ],
  profesional: [
    { a: '/agenda', texto: 'Mi agenda', icono: CalendarDays, area: 'turnos', descripcion: 'Turnos del día y de la semana.' },
    { a: '/disponibilidad', texto: 'Mi disponibilidad', icono: CalendarClock, area: 'turnos', descripcion: 'Horarios de atención y días sin atención.' },
    { a: '/cursos-a-cargo', texto: 'Cursos a cargo', icono: GraduationCap, area: 'cursos', descripcion: 'Entregas y devoluciones.' },
    { a: '/gestion-cursos', texto: 'Editar cursos', icono: SquarePen, area: 'cursos', descripcion: 'Módulos, clases y actividades.' },
    { a: '/contenidos', texto: 'Mis contenidos', icono: FileText, area: 'cursos', descripcion: 'Artículos de la biblioteca.' },
    { a: '/pacientes/nuevo', texto: 'Nuevo paciente', icono: UserPlus, area: 'gestion', descripcion: 'Crear la cuenta de un paciente.' },
    MI_CUENTA,
  ],
  recepcion: [
    { a: '/pacientes', texto: 'Pacientes', icono: Users, area: 'turnos', descripcion: 'Fichas, turnos y reprogramaciones.' },
    { a: '/pacientes/nuevo', texto: 'Nuevo paciente', icono: UserPlus, area: 'gestion', descripcion: 'Crear la cuenta de un paciente.' },
    { a: '/inscripciones', texto: 'Inscripciones', icono: Wallet, area: 'cursos', descripcion: 'Inscribir a cursos y registrar pagos.' },
    MI_CUENTA,
  ],
  admin: [
    { a: '/admin/cuentas', texto: 'Cuentas', icono: ClipboardList, area: 'gestion', descripcion: 'Personal, roles y accesos.' },
    { a: '/disponibilidad', texto: 'Agendas', icono: CalendarClock, area: 'turnos', descripcion: 'Horarios y bloqueos de cada profesional.' },
    { a: '/pacientes', texto: 'Pacientes', icono: Users, area: 'turnos', descripcion: 'Fichas y turnos.' },
    { a: '/inscripciones', texto: 'Inscripciones', icono: Wallet, area: 'cursos', descripcion: 'Inscripciones y pagos.' },
    { a: '/gestion-cursos', texto: 'Cursos', icono: GraduationCap, area: 'cursos', descripcion: 'Crear cursos y asignar responsables.' },
    { a: '/contenidos', texto: 'Contenidos', icono: FileText, area: 'cursos', descripcion: 'Biblioteca educativa.' },
    MI_CUENTA,
  ],
};

export function rolPorDefecto(usuario) {
  return PRIORIDAD_ROLES.find((rol) => usuario?.roles.includes(rol)) ?? null;
}