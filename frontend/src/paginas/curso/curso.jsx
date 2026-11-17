import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ChevronRight, CircleCheck, Circle, Lock } from 'lucide-react';
import { obtenerCurso } from '../../servicios/cursos.js';
import { useSesion } from '../../contexto/sesion/sesionContexto.js';
import { tieneRol } from '../../utilidades/roles.js';
import BarraProgreso from '../../componentes/barraProgreso/barraProgreso.jsx';
import './curso.css';

const NOMBRES_ESTADO = { borrador: 'Borrador', publicado: 'Publicado', archivado: 'Archivado' };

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

  const esPaciente = tieneRol(usuario, 'paciente');

  if (error) {
    return (
      <section className="curso">
        <div className="tarjeta vacio">
          <Lock size={32} aria-hidden="true" />
          <h1 className="curso__sin-acceso">No podés acceder a este curso</h1>
          <p>{error}</p>
          {esPaciente && <Link to="/cursos" className="boton-enlace boton-enlace--secundario">Volver a mis cursos</Link>}
        </div>
      </section>
    );
  }

  const clases = curso.modulos.flatMap((m) => m.clases);
  const completadas = clases.filter((c) => c.completada).length;
  let numeroClase = 0; // numeración corrida de las clases a lo largo de todo el curso

  return (
    <section className="curso">
      {esPaciente && <Link to="/cursos" className="curso__volver">← Mis cursos</Link>}

      <header className="encabezado-pagina">
        <div>
          <p className="etiqueta-seccion">Curso</p>
          <h1>{curso.titulo}</h1>
          <p>{curso.descripcion}</p>
        </div>
        {curso.estado !== 'publicado' && <span className={`estado estado--${curso.estado}`}>{NOMBRES_ESTADO[curso.estado]}</span>}
      </header>

      {esPaciente && (
        <div className="tarjeta curso__progreso">
          <BarraProgreso completadas={completadas} total={clases.length} />
        </div>
      )}

      {tieneRol(usuario, 'profesional') && (
        <p>
          <Link to={`/cursos/${curso.id}/entregas`} className="boton-enlace boton-enlace--secundario boton-enlace--chico">
            Ver entregas del curso
          </Link>
        </p>
      )}

      <div className="curso__modulos">
        {curso.modulos.map((modulo, i) => (
          <div key={modulo.id} className="tarjeta curso__modulo">
            <p className="etiqueta-seccion">Módulo {i + 1}</p>
            <h2>{modulo.titulo}</h2>
            <ol className="curso__clases">
              {modulo.clases.map((clase) => {
                numeroClase += 1;
                return (
                  <li key={clase.id}>
                    <Link to={`/clases/${clase.id}`} className={`curso__clase ${clase.completada ? 'curso__clase--completada' : ''}`}>
                      {clase.completada ? (
                        <CircleCheck size={20} className="curso__icono-estado" aria-label="Completada" />
                      ) : (
                        <Circle size={20} className="curso__icono-estado" aria-label="Pendiente" />
                      )}
                      <span className="curso__clase-texto">
                        <small>Clase {numeroClase}</small>
                        {clase.titulo}
                      </span>
                      <ChevronRight size={18} className="curso__flecha" aria-hidden="true" />
                    </Link>
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </div>
    </section>
  );
}

export default Curso;