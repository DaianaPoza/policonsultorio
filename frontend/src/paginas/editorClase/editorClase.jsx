import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import {
  obtenerEstructuraCurso,
  editarClase,
  agregarActividad,
  editarActividad,
  eliminarActividad,
} from '../../servicios/editorCursos.js';
import './editorClase.css';

// Fecha guardada (instante) → "AAAA-MM-DD" en Argentina, para el campo de tipo date
function aFechaInput(iso) {
  return iso ? new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }) : '';
}

function FormularioClase({ clase, onGuardar }) {
  const [valores, setValores] = useState({
    titulo: clase.titulo,
    contenido: clase.contenido,
    videoUrl: clase.videoUrl ?? '',
  });

  function manejarCambio(e) {
    setValores({ ...valores, [e.target.name]: e.target.value });
  }

  function manejarEnvio(e) {
    e.preventDefault();
    onGuardar({ ...valores, videoUrl: valores.videoUrl.trim() || null });
  }

  return (
    <form className="tarjeta editor-clase__formulario" onSubmit={manejarEnvio} noValidate>
      <label>
        Título
        <input name="titulo" value={valores.titulo} onChange={manejarCambio} />
      </label>
      <label>
        Contenido de la clase
        <textarea name="contenido" rows={10} value={valores.contenido} onChange={manejarCambio} />
      </label>
      <label>
        Enlace al video (opcional)
        <input name="videoUrl" placeholder="https://…" value={valores.videoUrl} onChange={manejarCambio} />
      </label>
      <button type="submit">Guardar clase</button>
    </form>
  );
}

function FormularioActividad({ actividad, textoBoton, onGuardar, onCancelar }) {
  const [consigna, setConsigna] = useState(actividad?.consigna ?? '');
  const [fechaLimite, setFechaLimite] = useState(aFechaInput(actividad?.fechaLimite));

  async function manejarEnvio(e) {
    e.preventDefault();
    const ok = await onGuardar({ consigna, fechaLimite: fechaLimite || null });
    if (ok && !actividad) {
      setConsigna('');
      setFechaLimite('');
    }
  }

  return (
    <form className="formulario-actividad" onSubmit={manejarEnvio} noValidate>
      <label>
        Consigna
        <textarea rows={2} value={consigna} onChange={(e) => setConsigna(e.target.value)} />
      </label>
      <label>
        Fecha límite (opcional)
        <input type="date" value={fechaLimite} onChange={(e) => setFechaLimite(e.target.value)} />
      </label>
      <div className="formulario-actividad__acciones">
        <button type="submit">{textoBoton}</button>
        {onCancelar && <button type="button" className="boton-secundario" onClick={onCancelar}>Cancelar</button>}
      </div>
    </form>
  );
}

function EditorClase() {
  const { cursoId, claseId } = useParams();
  const [curso, setCurso] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [editandoActividadId, setEditandoActividadId] = useState(null);

  useEffect(() => {
    obtenerEstructuraCurso(cursoId)
      .then(setCurso)
      .catch((err) => setError(err.message))
      .finally(() => setCargando(false));
  }, [cursoId]);

  async function ejecutar(accion, textoExito = '') {
    setError('');
    setMensaje('');
    try {
      setCurso(await accion());
      if (textoExito) setMensaje(textoExito);
      return true;
    } catch (err) {
      setError(err.detalles?.[0]?.mensaje || err.message);
      return false;
    }
  }

  if (cargando) return <p>Cargando…</p>;
  if (!curso) return <p className="mensaje-error">{error}</p>;

  // Buscamos la clase dentro de la estructura del curso
  const modulo = curso.modulos.find((m) => m.clases.some((c) => c.id === claseId));
  const clase = modulo?.clases.find((c) => c.id === claseId);
  if (!clase) return <p className="mensaje-error">La clase no pertenece a este curso.</p>;

  return (
    <section className="editor-clase">
      <Link to={`/gestion-cursos/${curso.id}`}>← {curso.titulo}</Link>
      <p className="editor-clase__modulo">{modulo.titulo}</p>
      <h1>Editar clase</h1>
      <p>
        <Link to={`/clases/${clase.id}`}>Ver como la ve el paciente ↗</Link>
      </p>

      <div aria-live="polite">
        {mensaje && <p className="mensaje-ok">{mensaje}</p>}
        {error && <p className="mensaje-error">{error}</p>}
      </div>

      <FormularioClase key={clase.id} clase={clase} onGuardar={(datos) => ejecutar(() => editarClase(clase.id, datos), 'Clase guardada.')} />

      <h2>Actividades</h2>
      {clase.actividades.length === 0 && <p>Esta clase no tiene actividades.</p>}

      <ul className="editor-clase__actividades">
        {clase.actividades.map((a) => (
          <li key={a.id} className="tarjeta">
            {editandoActividadId === a.id ? (
              <FormularioActividad
                actividad={a}
                textoBoton="Guardar"
                onGuardar={async (datos) => {
                  const ok = await ejecutar(() => editarActividad(a.id, datos), 'Actividad actualizada.');
                  if (ok) setEditandoActividadId(null);
                  return ok;
                }}
                onCancelar={() => setEditandoActividadId(null)}
              />
            ) : (
              <>
                <p className="editor-clase__consigna">{a.consigna}</p>
                <p className="editor-clase__detalle">
                  {a.fechaLimite ? `Fecha límite: ${aFechaInput(a.fechaLimite).split('-').reverse().join('/')}` : 'Sin fecha límite'} ·{' '}
                  {a.entregas} entrega(s)
                </p>
                <div className="formulario-actividad__acciones">
                  <button type="button" className="boton-secundario" onClick={() => setEditandoActividadId(a.id)}>Editar</button>
                  <button
                    type="button"
                    className="boton-peligro"
                    disabled={a.entregas > 0}
                    title={a.entregas > 0 ? 'Tiene entregas de pacientes' : undefined}
                    onClick={() => window.confirm('¿Eliminar esta actividad?') && ejecutar(() => eliminarActividad(a.id), 'Actividad eliminada.')}
                  >
                    Eliminar
                  </button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>

      <div className="tarjeta">
        <h3 className="editor-clase__subtitulo">Nueva actividad</h3>
        <FormularioActividad textoBoton="+ Agregar actividad" onGuardar={(datos) => ejecutar(() => agregarActividad(clase.id, datos), 'Actividad agregada.')} />
      </div>
    </section>
  );
}

export default EditorClase;