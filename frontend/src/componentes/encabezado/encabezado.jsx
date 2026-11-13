import { Link, useNavigate } from 'react-router';
import { useSesion } from '../../contexto/sesion/sesionContexto.js';
import { tieneRol } from '../../utilidades/roles.js';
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

            {/* Paciente */}
            {tieneRol(usuario, 'paciente') && <Link to="/mis-datos">Mis datos</Link>}
            {tieneRol(usuario, 'paciente') && <Link to="/turnos/nuevo">Sacar turno</Link>}
            {tieneRol(usuario, 'paciente') && <Link to="/turnos/mios">Mis turnos</Link>}
            {tieneRol(usuario, 'paciente') && <Link to="/mi-historia">Mi historia</Link>}
            {tieneRol(usuario, 'paciente') && <Link to="/cursos">Mis cursos</Link>}

            {/* Recepción y admin */}
            {tieneRol(usuario, 'recepcion', 'admin') && <Link to="/pacientes">Pacientes</Link>}
            {tieneRol(usuario, 'recepcion', 'admin') && <Link to="/inscripciones">Inscripciones</Link>}

            {/* Personal */}
            {tieneRol(usuario, 'recepcion', 'admin', 'profesional') && (
              <Link to="/pacientes/nuevo">Nuevo paciente</Link>
            )}

            {/* Profesional */}
            {tieneRol(usuario, 'profesional') && <Link to="/agenda">Mi agenda</Link>}
            {tieneRol(usuario, 'profesional') && <Link to="/cursos-a-cargo">Cursos a cargo</Link>}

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