// Función única para hablar con el backend.
export async function pedirApi(ruta, opciones = {}) {
  let respuesta;
  try {
    respuesta = await fetch(`/api${ruta}`, {
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include', // enviará la cookie de sesión (Etapa 2)
      ...opciones,
    });
  } catch {
    throw new Error('No se pudo conectar con el servidor');
  }

  const datos = await respuesta.json().catch(() => null);

  if (!respuesta.ok) {
    throw new Error(datos?.error || `Error ${respuesta.status}: el servidor no respondió correctamente`);
  }
  return datos;
}