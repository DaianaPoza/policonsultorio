import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { listarCursosAsignados } from '../../servicios/cursos.js';
import './cursosACargo.css';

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
  if (error) return <p className="cursos-a-cargo__error">{error}</p>;

  return (
    <section className="cursos-a-cargo">
      <h2>Cursos a cargo</h2>
      {cursos.length === 0 ? (
        <p>No tenés cursos asignados.</p>
      ) : (
        <ul className="cursos-a-cargo__lista">
          {cursos.map((c) => (
            <li key={c.id} className="cursos-a-cargo__item">
              <div>
                <strong>{c.titulo}</strong>
                <span className={`cursos-a-cargo__estado cursos-a-cargo__estado--${c.estado}`}>{c.estado}</span>
                <br />
                {c.inscriptos} inscripto(s)
              </div>
              <div className="cursos-a-cargo__enlaces">
                <Link to={`/cursos/${c.id}`}>Ver curso</Link>
                <Link to={`/cursos/${c.id}/entregas`}>Ver entregas</Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default CursosACargo;