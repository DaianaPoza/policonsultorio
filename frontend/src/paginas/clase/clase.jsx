import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Check, CircleCheck, Lock, Play, SquarePen } from 'lucide-react';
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
            <span className={`insignia ${aprobada ? 'insignia--ok' : 'insignia--aviso'}`}>{NOMBRES_RESULTADO[devolucion.resultado]}</span>
            <span>{devolucion.profesional} · {formatearFechaHora(devolucion.actualizadaEn)} h</span>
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
            rows={5}
            value={respuesta}
            onChange={(e) => setRespuesta(e.target.value)}
            placeholder="Escribí tu respuesta"
            aria-label="Tu respuesta"
          />
          {entrega && <p className="entrega__info">Última entrega: {formatearFechaHora(entrega.actualizadaEn)} h</p>}
          {error && <p className="mensaje-error">{error}</p>}
          {ok && <p className="mensaje-ok">{ok}</p>}
          <button type="submit" disabled={enviando || !respuesta.trim()}>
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
      <section className="clase">
        <div className="tarjeta vacio">
          <Lock size={32} aria-hidden="true" />
          <h1 className="clase__sin-acceso">No podés acceder a esta clase</h1>
          <p>{error}</p>
        </div>
      </section>
    );
  }

  const esPaciente = tieneRol(usuario, 'paciente');

  return (
    <section className="clase">
      <Link to={`/cursos/${clase.curso.id}`} className="clase__volver">← {clase.curso.titulo}</Link>

      <header className="encabezado-pagina">
        <div>
          <p className="etiqueta-seccion">{clase.modulo}</p>
          <h1>{clase.titulo}</h1>
        </div>
        {esPaciente && clase.completada && (
          <span className="insignia insignia--ok">Completada</span>
        )}
      </header>

      {error && <p className="mensaje-error" role="alert">{error}</p>}

      <article className="tarjeta clase__contenido">
        {clase.contenido ? <p>{clase.contenido}</p> : <p className="clase__sin-contenido">Esta clase todavía no tiene contenido.</p>}
        {clase.videoUrl && (
          <a href={clase.videoUrl} target="_blank" rel="noopener noreferrer" className="boton-enlace boton-enlace--secundario clase__video">
            <Play size={16} aria-hidden="true" /> Ver video de la clase
          </a>
        )}
      </article>

      {clase.actividades.length > 0 && (
        <div className="clase__actividades">
          {clase.actividades.map((a) => (
            <div key={a.id} className="tarjeta clase__actividad">
              <p className="clase__actividad-titulo">
                <span className="clase__actividad-icono" aria-hidden="true"><SquarePen size={18} /></span>
                Actividad
              </p>
              <p className="clase__consigna">{a.consigna}</p>
              {esPaciente && <FormularioEntrega actividad={a} onEntregada={registrarEntrega} />}
            </div>
          ))}
        </div>
      )}

      {esPaciente && (
        <div className="clase__completar">
          {clase.completada ? (
            <p className="clase__completada">
              <CircleCheck size={20} aria-hidden="true" /> Clase completada
            </p>
          ) : (
            <button type="button" onClick={marcarCompletada}>
              <Check size={18} aria-hidden="true" /> Marcar como completada
            </button>
          )}
        </div>
      )}
    </section>
  );
}

export default Clase;