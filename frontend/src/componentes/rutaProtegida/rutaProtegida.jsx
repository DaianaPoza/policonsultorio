import { Navigate, useLocation } from 'react-router';
import { useSesion } from '../../contexto/sesion/sesionContexto.js';
import { tieneRol } from '../../utilidades/roles.js';

// Envuelve páginas que requieren sesión (y opcionalmente ciertos roles).
// OJO: esto solo ordena la interfaz. La protección REAL está en el backend (401/403).
function RutaProtegida({ children, roles }) {
  const { usuario, cargando } = useSesion();
  const ubicacion = useLocation();

  if (cargando) return <p>Verificando sesión…</p>;

  if (!usuario) {
    return <Navigate to="/ingresar" replace state={{ desde: ubicacion.pathname }} />;
  }

  if (roles && !tieneRol(usuario, ...roles)) {
    return (
      <section>
        <h2>Acceso no permitido</h2>
        <p>Tu cuenta no tiene permiso para ver esta sección.</p>
      </section>
    );
  }

  return children;
}

export default RutaProtegida;