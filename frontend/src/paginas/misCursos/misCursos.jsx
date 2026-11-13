import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { listarMisCursos, listarCatalogo } from '../../servicios/cursos.js';
import { formatearPesos } from '../../utilidades/dinero.js';
import BarraProgreso from '../../componentes/barraProgreso/barraProgreso.jsx';
import './misCursos.css';

function MisCursos() {
  const [inscripciones, setInscripciones] = useState([]);
  const [catalogo, setCatalogo] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([listarMisCursos(), listarCatalogo()])
      .then(([mios, todos]) => {
        setInscripciones(mios);
        setCatalogo(todos);
      })
      .catch((err) => setError(err.message))
      .finally(() => setCargando(false));
  }, []);

  if (cargando) return <p>Cargando cursos…</p>;
  if (error) return <p className="mis-cursos__error">{error}</p>;

  const idsInscriptos = new Set(inscripciones.map((i) => i.curso.id));
  const disponibles = catalogo.filter((c) => !idsInscriptos.has(c.id));

  return (
    <section className="mis-cursos">
      <h2>Mis cursos</h2>

      {inscripciones.length === 0 ? (
        <p>Todavía no estás inscripto/a en ningún curso.</p>
      ) : (
        <ul className="mis-cursos__lista">
          {inscripciones.map((i) => (
            <li key={i.inscripcionId} className="tarjeta-curso">
              <h3>{i.curso.titulo}</h3>
              <p>{i.curso.descripcion}</p>

              {i.estado === 'activa' ? (
                <>
                  <BarraProgreso completadas={i.progreso.completadas} total={i.progreso.totalClases} />
                  <Link to={`/cursos/${i.curso.id}`} className="tarjeta-curso__entrar">Entrar al curso →</Link>
                </>
              ) : (
                <p className="tarjeta-curso__pendiente">
                  Inscripción pendiente de pago ({formatearPesos(i.curso.precio)}). Acercate a recepción para registrarlo.
                </p>
              )}
            </li>
          ))}
        </ul>
      )}

      {disponibles.length > 0 && (
        <>
          <h3>Otros cursos disponibles</h3>
          <ul className="mis-cursos__lista">
            {disponibles.map((c) => (
              <li key={c.id} className="tarjeta-curso tarjeta-curso--disponible">
                <h4>{c.titulo}</h4>
                <p>{c.descripcion}</p>
                <p className="tarjeta-curso__detalle">
                  {formatearPesos(c.precio)} · {c.profesionales.join(', ')}
                </p>
                <p className="tarjeta-curso__detalle">Para inscribirte, consultá en recepción.</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

export default MisCursos;