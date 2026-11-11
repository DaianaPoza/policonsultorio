// Función única para hablar con el backend.
export async function pedirApi(ruta, opciones = {}) {
  let respuesta;
  try {
    respuesta = await fetch(`/api${ruta}`, {
      ...opciones,
      headers: { 'Content-Type': 'application/json', ...opciones.headers },
      credentials: 'include', // envía la cookie de sesión
    });
  } catch {
    const error = new Error('No se pudo conectar con el servidor');
    error.estado = 0;
    throw error;
  }

  const datos = await respuesta.json().catch(() => null);

  if (!respuesta.ok) {
    const error = new Error(
      datos?.error || datos?.message || `Error ${respuesta.status}: el servidor no respondió correctamente`
    );
    error.estado = respuesta.status; // 400, 401, 403, 409...
    error.detalles = datos?.detalles; // errores por campo (validación del servidor)
    throw error;
  }
  return datos;
}