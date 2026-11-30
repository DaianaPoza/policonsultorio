// Cuentas de la demo pública. Un solo lugar para toda la app.
// Los emails NO son secretos (están en el README); la contraseña vive en DEMO_CLAVE.

// Qué cuenta usa cada botón "Entrar como…"
export const CUENTAS_DEMO = {
  paciente: 'ana@policonsultorio.test',
  profesional: 'bruno@policonsultorio.test',
  recepcion: 'rocio@policonsultorio.test',
  admin: 'alicia@policonsultorio.test',
};

// Todas las cuentas que crea el seed: nadie debe poder romperlas desde la demo
const PROTEGIDAS = new Set([
  ...Object.values(CUENTAS_DEMO),
  'luis@policonsultorio.test',
  'carla@policonsultorio.test',
]);

export const MENSAJE_CUENTA_DEMO =
  'Esta es una cuenta de demostración: no se puede modificar, así la demo sigue funcionando para todos.';

export function demoHabilitada() {
  return process.env.DEMO_HABILITADO === 'true' && Boolean(process.env.DEMO_CLAVE);
}

// ¿Este email es de una cuenta protegida? (solo cuando la demo está activa)
export function esCuentaProtegida(email) {
  if (!demoHabilitada()) return false;
  return PROTEGIDAS.has(String(email ?? '').trim().toLowerCase());
}

export function listarCuentasProtegidas() {
  return demoHabilitada() ? [...PROTEGIDAS] : [];
}