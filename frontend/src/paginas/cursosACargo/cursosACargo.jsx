import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { GraduationCap, Users } from 'lucide-react';
import { listarCursosAsignados } from '../../servicios/cursos.js';
import './cursosACargo.css';

const NOMBRES_ESTADO = { borrador: 'Borrador', publicado: 'Publicado', archivado: 'Archivado' };

function CursosACargo() {
  const [cursos, setCursos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    listarCursosAsignados()
      .then(setCursos)
      .catch((err) => setError(err.message))
      .finally(() => setCargando(false));
  }, []);

  if (cargando) return <p>Cargando cursos…</p>;
  if (error) return <p className="mensaje-error">{error}</p>;

  return (
    <section className="cursos-a-cargo">
      <header className="encabezado-pagina">
        <div>
          <h1>Cursos a cargo</h1>
          <p>Revisá las entregas de tus pacientes y dejales una devolución.</p>
        </div>
        <Link to="/gestion-cursos" className="boton-enlace boton-enlace--secundario">Editar cursos</Link>
      </header>

      {cursos.length === 0 ? (
        <div className="tarjeta vacio">
          <GraduationCap size={32} aria-hidden="true" />
          <p>No tenés cursos asignados.</p>
        </div>
      ) : (
        <ul className="cursos-a-cargo__grilla">
          {cursos.map((c) => (
            <li key={c.id} className="tarjeta cursos-a-cargo__item">
              <div className="cursos-a-cargo__cabecera">
                <span className="cursos-a-cargo__icono" aria-hidden="true"><GraduationCap size={20} /></span>
                <span className={`estado estado--${c.estado}`}>{NOMBRES_ESTADO[c.estado]}</span>
              </div>
              <h2>{c.titulo}</h2>
              <p className="cursos-a-cargo__inscriptos">
                <Users size={16} aria-hidden="true" /> {c.inscriptos} inscripto(s)
              </p>
              <div className="cursos-a-cargo__acciones">
                <Link to={`/cursos/${c.id}/entregas`} className="boton-enlace boton-enlace--chico">Ver entregas</Link>
                <Link to={`/cursos/${c.id}`} className="boton-enlace boton-enlace--secundario boton-enlace--chico">Ver curso</Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default CursosACargo;