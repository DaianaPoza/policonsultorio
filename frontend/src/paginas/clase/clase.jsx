import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { obtenerClase, completarClase, entregarActividad } from '../../servicios/cursos.js';
import { useSesion } from '../../contexto/sesion/sesionContexto.js';
import { tieneRol } from '../../utilidades/roles.js';
import { formatearFechaHora } from '../../utilidades/fechas.js';
import './clase.css';

const NOMBRES_RESULTADO = { aprobada: 'Aprobada', rehacer: 'Para rehacer' };

// Formulario de una actividad: entregar, ver la devolución y, si corresponde, volver a entregar
function FormularioEntrega({ actividad, onEntregada }) {
  const entrega = actividad.miEntrega;
  const devolucion = entrega?.devolucion;
  const aprobada = devolucion?.resultado === 'aprobada';

  const [respuesta, setRespuesta] = useState(entrega?.respuesta ?? '');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');

  async function manejarEnvio(evento) {
    evento.preventDefault();
    setEnviando(true);
    setError('');
    setOk('');
    try {
      const nueva = await entregarActividad(actividad.id, respuesta);
      setOk(entrega ? 'Respuesta actualizada.' : 'Actividad entregada.');
      onEntregada(actividad.id, nueva);
    } catch (err) {
      setError(err.detalles?.[0]?.mensaje || err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="entrega">
      {devolucion && (
        <div className={`entrega__devolucion entrega__devolucion--${devolucion.resultado}`}>
          <p className="entrega__devolucion-titulo">
            <strong>Devolución: {NOMBRES_RESULTADO[devolucion.resultado]}</strong> · {devolucion.profesional} ·{' '}
            {formatearFechaHora(devolucion.actualizadaEn)} h
          </p>
          <p className="entrega__devolucion-texto">{devolucion.comentario}</p>
        </div>
      )}

      {aprobada ? (
        <>
          <p className="entrega__info">Tu respuesta (aprobada, ya no se puede modificar):</p>
          <p className="entrega__respuesta-final">{entrega.respuesta}</p>
        </>
      ) : (
        <form className="entrega__formulario" onSubmit={manejarEnvio} noValidate>
          <textarea
            rows={4}
            value={respuesta}
            onChange={(e) => setRespuesta(e.target.value)}
            placeholder="Escribí tu respuesta"
          />
          {entrega && (
            <p className="entrega__info">Última entrega: {formatearFechaHora(entrega.actualizadaEn)} h</p>
          )}
          {error && <p className="entrega__error">{error}</p>}
          {ok && <p className="entrega__ok">{ok}</p>}
          <button type="submit" disabled={enviando}>
            {enviando ? 'Enviando…' : entrega ? 'Actualizar respuesta' : 'Entregar'}
          </button>
        </form>
      )}
    </div>
  );
}

function Clase() {
  const { claseId } = useParams();
  const { usuario } = useSesion();
  const [clase, setClase] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    obtenerClase(claseId)
      .then(setClase)
      .catch((err) => setError(err.message))
      .finally(() => setCargando(false));
  }, [claseId]);

  async function marcarCompletada() {
    try {
      await completarClase(claseId);
      setClase((c) => ({ ...c, completada: true }));
    } catch (err) {
      setError(err.message);
    }
  }

  function registrarEntrega(actividadId, entrega) {
    setClase((c) => ({
      ...c,
      actividades: c.actividades.map((a) => (a.id === actividadId ? { ...a, miEntrega: entrega } : a)),
    }));
  }

  if (cargando) return <p>Cargando clase…</p>;
  if (!clase) {
    return (
      <section>
        <h2>No podés acceder a esta clase</h2>
        <p className="clase__error">{error}</p>
      </section>
    );
  }

  const esPaciente = tieneRol(usuario, 'paciente');

  return (
    <section className="clase">
      <Link to={`/cursos/${clase.curso.id}`}>← {clase.curso.titulo}</Link>
      <p className="clase__modulo">{clase.modulo}</p>
      <h2>{clase.titulo}</h2>

      {error && <p className="clase__error" role="alert">{error}</p>}

      <p className="clase__contenido">{clase.contenido}</p>

      {clase.videoUrl && (
        <p>
          <a href={clase.videoUrl} target="_blank" rel="noopener noreferrer">Ver video de la clase ↗</a>
        </p>
      )}

      {clase.actividades.length > 0 && (
        <div className="clase__actividades">
          <h3>Actividad</h3>
          {clase.actividades.map((a) => (
            <div key={a.id} className="clase__actividad">
              <p className="clase__consigna">{a.consigna}</p>
              {esPaciente && <FormularioEntrega actividad={a} onEntregada={registrarEntrega} />}
            </div>
          ))}
        </div>
      )}

      {esPaciente && (
        <div className="clase__completar">
          {clase.completada ? (
            <span className="clase__completada">✓ Clase completada</span>
          ) : (
            <button type="button" onClick={marcarCompletada}>Marcar como completada</button>
          )}
        </div>
      )}
    </section>
  );
}

export default Clase;