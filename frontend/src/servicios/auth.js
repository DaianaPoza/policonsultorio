// Funciones de sesión. Hablan con Better Auth (/api/auth/...) y con nuestra ruta /api/yo.
import { pedirApi } from './api.js';

export function ingresar(email, password) {
  return pedirApi('/auth/sign-in/email', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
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