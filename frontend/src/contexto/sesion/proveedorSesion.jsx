import { useEffect, useState } from 'react';
import { SesionContexto } from './sesionContexto.js';
import {
  obtenerUsuarioActual,
  ingresar as ingresarApi,
  salir as salirApi,
} from '../../servicios/auth.js';
import { rolPorDefecto } from '../../utilidades/menu.js';

function ProveedorSesion({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [rolElegido, setRolElegido] = useState(null);

  useEffect(() => {
    obtenerUsuarioActual()
      .then(setUsuario)
      .catch(() => setUsuario(null))
      .finally(() => setCargando(false));
  }, []);

  async function ingresar(email, password) {
    await ingresarApi(email, password);
    const datos = await obtenerUsuarioActual();
    setRolElegido(null);
    setUsuario(datos);
  }

  async function salir() {
    await salirApi();
    setUsuario(null);
    setRolElegido(null);
  }

  // Desde qué rol está usando la app (solo NAVEGACIÓN; no da ni quita permisos).
  // Se calcula: si eligió un rol que realmente tiene, ese; si no, el de mayor prioridad.
  const rolActivo = usuario?.roles.includes(rolElegido) ? rolElegido : rolPorDefecto(usuario);

  return (
    <SesionContexto.Provider
      value={{ usuario, cargando, ingresar, salir, rolActivo, setRolActivo: setRolElegido }}
    >
      {children}
    </SesionContexto.Provider>
  );
}

export default ProveedorSesion;