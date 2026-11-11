import { useEffect, useState } from 'react';
import { SesionContexto } from './sesionContexto.js';
import {
  obtenerUsuarioActual,
  ingresar as ingresarApi,
  salir as salirApi,
} from '../../servicios/auth.js';

function ProveedorSesion({ children }) {
  const [usuario, setUsuario] = useState(null); // null = sin sesión
  const [cargando, setCargando] = useState(true); // true mientras preguntamos al servidor

  // Al abrir la app: ¿hay una sesión activa (cookie válida)?
  useEffect(() => {
    obtenerUsuarioActual()
      .then(setUsuario)
      .catch(() => setUsuario(null))
      .finally(() => setCargando(false));
  }, []);

  async function ingresar(email, password) {
    await ingresarApi(email, password); // Better Auth crea la sesión y envía la cookie
    const datos = await obtenerUsuarioActual(); // pedimos nombre y ROLES a nuestra API
    setUsuario(datos);
  }

  async function salir() {
    await salirApi(); // el servidor borra la sesión
    setUsuario(null);
  }

  return (
    <SesionContexto.Provider value={{ usuario, cargando, ingresar, salir }}>
      {children}
    </SesionContexto.Provider>
  );
}

export default ProveedorSesion;