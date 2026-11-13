import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { obtenerCurso } from '../../servicios/cursos.js';
import { useSesion } from '../../contexto/sesion/sesionContexto.js';
import { tieneRol } from '../../utilidades/roles.js';
import BarraProgreso from '../../componentes/barraProgreso/barraProgreso.jsx';
import './curso.css';

function Curso() {
  const { cursoId } = useParams();
  const { usuario } = useSesion();
  const [curso, setCurso] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    obtenerCurso(cursoId)
      .then(setCurso)
      .catch((err) => setError(err.message)) // por ejemplo: "Inscripción pendiente de pago…"
      .finally(() => setCargando(false));
  }, [cursoId]);

  if (cargando) return <p>Cargando curso…</p>;

  if (error) {
    return (
      <section>
        <h2>No podés acceder a este curso</h2>
        <p className="curso__error">{error}</p>
        {tieneRol(usuario, 'paciente') && <Link to="/cursos">← Volver a mis cursos</Link>}
      </section>
    );
  }

  const clases = curso.modulos.flatMap((m) => m.clases);
  const completadas = clases.filter((c) => c.completada).length;

  return (
    <section className="curso">
      {tieneRol(usuario, 'paciente') && <Link to="/cursos">← Mis cursos</Link>}
      <h2>
        {curso.titulo}
        {curso.estado !== 'publicado' && <span className="curso__estado"> ({curso.estado})</span>}
      </h2>
      <p>{curso.descripcion}</p>

      {tieneRol(usuario, 'paciente') && <BarraProgreso completadas={completadas} total={clases.length} />}

      {tieneRol(usuario, 'profesional') && (
        <p>
          <Link to={`/cursos/${curso.id}/entregas`}>Ver entregas del curso</Link>
        </p>
      )}

      <ol className="curso__modulos">
        {curso.modulos.map((modulo) => (
          <li key={modulo.id}>
            <h3>{modulo.titulo}</h3>
            <ol className="curso__clases">
              {modulo.clases.map((clase) => (
                <li key={clase.id}>
                  <Link to={`/clases/${clase.id}`}>{clase.titulo}</Link>
                  {clase.completada && <span className="curso__completada"> ✓ completada</span>}
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default Curso;