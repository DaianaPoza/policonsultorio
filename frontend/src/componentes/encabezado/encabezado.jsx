import { Link, useNavigate } from 'react-router';
import { useSesion } from '../../contexto/sesion/sesionContexto.js';
import './encabezado.css';

function Encabezado() {
  const { usuario, salir } = useSesion();
  const navegar = useNavigate();

  async function manejarSalir() {
    await salir();
    navegar('/ingresar');
  }

  return (
    <header className="encabezado">
      <Link to="/" className="encabezado__marca">Policonsultorio (prueba)</Link>
      <nav className="encabezado__nav">
        {usuario ? (
          <>
            <Link to="/mi-panel">Mi panel</Link>
            <span className="encabezado__usuario">{usuario.nombre}</span>
            <button onClick={manejarSalir}>Salir</button>
          </>
        ) : (
          <Link to="/ingresar">Ingresar</Link>
        )}
      </nav>
    </header>
  );
}

export default Encabezado;