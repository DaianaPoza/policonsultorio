import { useEffect, useState } from 'react';
import { obtenerMiHistoria } from '../../servicios/historias.js';
import { formatearFechaHora } from '../../utilidades/fechas.js';
import './miHistoria.css';

const TIPOS = { alergia: 'Alergia', medicacion: 'Medicación', antecedente: 'Antecedente' };

// Vista del PACIENTE: solo lectura
function MiHistoria() {
  const [historia, setHistoria] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    obtenerMiHistoria()
      .then(setHistoria)
      .catch((err) => setError(err.message))
      .finally(() => setCargando(false));
  }, []);

  if (cargando) return <p>Cargando tu historia…</p>;
  if (error) return <p className="mi-historia__error">{error}</p>;

  return (
    <section className="mi-historia">
      <h2>Mi historia</h2>

      <h3>Datos relevantes</h3>
      {historia.datos.length === 0 ? (
        <p>No hay datos registrados.</p>
      ) : (
        <ul className="mi-historia__lista">
          {historia.datos.map((d) => (
            <li key={d.id}>
              <strong>{TIPOS[d.tipo]}:</strong> {d.descripcion}
            </li>
          ))}
        </ul>
      )}

      <h3>Indicaciones de tus consultas</h3>
      {historia.consultas.length === 0 ? (
        <p>Todavía no hay consultas registradas.</p>
      ) : (
        <ul className="mi-historia__consultas">
          {historia.consultas.map((c) => (
            <li key={c.id} className="consulta">
              <strong>{formatearFechaHora(c.fecha)} h · {c.profesional}</strong>
              {c.esEnmienda && <span className="consulta__correccion">Corrección</span>}
              <p>{c.indicaciones || 'Sin indicaciones registradas.'}</p>
            </li>
          ))}
        </ul>
      )}

      <p className="mi-historia__nota">
        Si notás algún dato incorrecto, comentalo en tu próxima consulta.
      </p>
    </section>
  );
}

export default MiHistoria;