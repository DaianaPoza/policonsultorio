import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { obtenerCurso, listarEntregasCurso } from '../../servicios/cursos.js';
import { formatearFechaHora } from '../../utilidades/fechas.js';
import './entregasCurso.css';

function EntregasCurso() {
  const { cursoId } = useParams();
  const [curso, setCurso] = useState(null);
  const [entregas, setEntregas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([obtenerCurso(cursoId), listarEntregasCurso(cursoId)])
      .then(([datosCurso, datosEntregas]) => {
        setCurso(datosCurso);
        setEntregas(datosEntregas);
      })
      .catch((err) => setError(err.message)) // "No estás asignado/a a este curso"
      .finally(() => setCargando(false));
  }, [cursoId]);

  if (cargando) return <p>Cargando entregas…</p>;
  if (error) {
    return (
      <section>
        <h2>Entregas</h2>
        <p className="entregas-curso__error">{error}</p>
        <Link to="/cursos-a-cargo">← Cursos a cargo</Link>
      </section>
    );
  }

  return (
    <section className="entregas-curso">
      <Link to="/cursos-a-cargo">← Cursos a cargo</Link>
      <h2>Entregas · {curso.titulo}</h2>
      <p className="entregas-curso__nota">En la Etapa 9 vas a poder corregir cada entrega y enviar una devolución.</p>

      {entregas.length === 0 ? (
        <p>Todavía no hay entregas.</p>
      ) : (
        <ul className="entregas-curso__lista">
          {entregas.map((e) => (
            <li key={e.id} className="entrega-curso">
              <p className="entrega-curso__encabezado">
                <strong>{e.paciente}</strong> · {e.clase} · {formatearFechaHora(e.actualizadaEn)} h
              </p>
              <p className="entrega-curso__consigna">{e.consigna}</p>
              <p className="entrega-curso__respuesta">{e.respuesta}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default EntregasCurso;