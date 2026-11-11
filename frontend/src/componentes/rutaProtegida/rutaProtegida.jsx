import { Navigate, useLocation } from 'react-router';
import { useSesion } from '../../contexto/sesion/sesionContexto.js';

// Envuelve páginas que requieren sesión.
// OJO: esto solo mejora la experiencia. La protección REAL está en el backend (401).
function RutaProtegida({ children }) {
  const { usuario, cargando } = useSesion();
  const ubicacion = useLocation();

  if (cargando) return <p>Verificando sesión…</p>;

  if (!usuario) {
    // Guardamos a dónde quería ir, para volver después de ingresar
    return <Navigate to="/ingresar" replace state={{ desde: ubicacion.pathname }} />;
  }

  return children;
}

export default RutaProtegida;