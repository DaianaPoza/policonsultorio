// Funciones de sesión. Hablan con Better Auth (/api/auth/...) y con nuestra ruta /api/yo.
import { pedirApi } from './api.js';

const enviar = (datos) => ({ method: 'POST', body: JSON.stringify(datos) });

export function ingresar(email, password) {
  return pedirApi('/auth/sign-in/email', enviar({ email, password }));
}

export function salir() {
  return pedirApi('/auth/sign-out', { method: 'POST', body: '{}' });
}

// Devuelve el usuario con sus roles, o null si no hay sesión (401 no es un error aquí)
export async function obtenerUsuarioActual() {
  try {
    return await pedirApi('/yo');
  } catch (error) {
    if (error.estado === 401) return null;
    throw error;
  }
}

// ----- Contraseñas (Etapa 14C) -----

// Pide el correo de recuperación. "redirectTo": la pantalla a la que vuelve el enlace del correo.
export function pedirRecuperacion(email) {
  return pedirApi('/auth/request-password-reset', enviar({ email, redirectTo: `${window.location.origin}/restablecer` }));
}

// Guarda la contraseña nueva usando el token que vino en el enlace
export function restablecerContrasena(token, newPassword) {
  return pedirApi('/auth/reset-password', enviar({ token, newPassword }));
}

// Con sesión iniciada: exige la contraseña actual
export function cambiarContrasena(currentPassword, newPassword, revokeOtherSessions) {
  return pedirApi('/auth/change-password', enviar({ currentPassword, newPassword, revokeOtherSessions }));
}


// ----- Modo demo (Etapa 15C) -----
export const estadoDemo = () => pedirApi('/demo');
export const ingresarDemo = (rol) => pedirApi('/demo/ingresar', enviar({ rol }));