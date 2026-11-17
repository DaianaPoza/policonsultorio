import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, GraduationCap } from 'lucide-react';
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
  if (error) return <p className="mensaje-error">{error}</p>;

  const idsInscriptos = new Set(inscripciones.map((i) => i.curso.id));
  const disponibles = catalogo.filter((c) => !idsInscriptos.has(c.id));

  return (
    <section className="mis-cursos">
      <header className="encabezado-pagina">
        <div>
          <h1>Mis cursos</h1>
          <p>Cursos para pacientes dictados por profesionales del policonsultorio.</p>
        </div>
      </header>

      {inscripciones.length === 0 ? (
        <div className="tarjeta vacio">
          <GraduationCap size={32} aria-hidden="true" />
          <p>Todavía no estás inscripto/a en ningún curso.</p>
        </div>
      ) : (
        <ul className="mis-cursos__grilla">
          {inscripciones.map((i) => (
            <li key={i.inscripcionId} className="tarjeta tarjeta-curso">
              <span className="tarjeta-curso__icono" aria-hidden="true"><GraduationCap size={20} /></span>
              <h2>{i.curso.titulo}</h2>
              <p className="tarjeta-curso__descripcion">{i.curso.descripcion}</p>

              {i.estado === 'activa' ? (
                <div className="tarjeta-curso__pie">
                  <BarraProgreso completadas={i.progreso.completadas} total={i.progreso.totalClases} />
                  <Link to={`/cursos/${i.curso.id}`} className="boton-enlace boton-enlace--chico tarjeta-curso__entrar">
                    Entrar al curso <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </div>
              ) : (
                <p className="aviso tarjeta-curso__pie">
                  Pendiente de pago ({formatearPesos(i.curso.precio)}). Acercate a recepción para registrarlo.
                </p>
              )}
            </li>
          ))}
        </ul>
      )}

      {disponibles.length > 0 && (
        <div className="mis-cursos__disponibles">
          <p className="etiqueta-seccion">Otros cursos disponibles</p>
          <ul className="mis-cursos__grilla">
            {disponibles.map((c) => (
              <li key={c.id} className="tarjeta tarjeta-curso tarjeta-curso--disponible">
                <h2>{c.titulo}</h2>
                <p className="tarjeta-curso__descripcion">{c.descripcion}</p>
                <p className="tarjeta-curso__detalle">
                  <strong>{formatearPesos(c.precio)}</strong> · {c.profesionales.join(', ')}
                </p>
                <p className="tarjeta-curso__detalle tarjeta-curso__pie">Para inscribirte, consultá en recepción.</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export default MisCursos;