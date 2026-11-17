import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Inbox } from 'lucide-react';
import { obtenerCurso, listarEntregasCurso, guardarDevolucion } from '../../servicios/cursos.js';
import { formatearFechaHora } from '../../utilidades/fechas.js';
import './entregasCurso.css';

const NOMBRES_RESULTADO = { aprobada: 'Aprobada', rehacer: 'Para rehacer' };

function FormularioDevolucion({ entrega, onGuardada, onCancelar }) {
  const [comentario, setComentario] = useState(entrega.devolucion?.comentario ?? '');
  const [resultado, setResultado] = useState(entrega.devolucion?.resultado ?? 'aprobada');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  async function manejarEnvio(evento) {
    evento.preventDefault();
    setGuardando(true);
    setError('');
    try {
      const devolucion = await guardarDevolucion(entrega.id, comentario, resultado);
      onGuardada(entrega.id, devolucion);
    } catch (err) {
      setError(err.detalles?.[0]?.mensaje || err.message);
      setGuardando(false);
    }
  }

  return (
    <form className="devolucion-form" onSubmit={manejarEnvio} noValidate>
      <label>
        Devolución para el paciente
        <textarea rows={3} value={comentario} onChange={(e) => setComentario(e.target.value)} />
      </label>

      {/* Dos opciones excluyentes: botones de radio con aspecto de "segmentos" */}
      <div className="segmentado" role="radiogroup" aria-label="Resultado">
        {Object.entries(NOMBRES_RESULTADO).map(([valor, texto]) => (
          <label key={valor}>
            <input
              type="radio"
              name={`resultado-${entrega.id}`}
              value={valor}
              checked={resultado === valor}
              onChange={() => setResultado(valor)}
            />
            {texto}
          </label>
        ))}
      </div>

      {error && <p className="mensaje-error">{error}</p>}
      <div className="devolucion-form__botones">
        <button type="submit" disabled={guardando || !comentario.trim()}>{guardando ? 'Guardando…' : 'Guardar devolución'}</button>
        {onCancelar && (
          <button type="button" className="boton-secundario" onClick={onCancelar}>Cancelar</button>
        )}
      </div>
    </form>
  );
}

function TarjetaEntrega({ entrega, onDevolucionGuardada }) {
  const [editando, setEditando] = useState(!entrega.devolucion);
  const { devolucion } = entrega;

  // Si el paciente volvió a entregar DESPUÉS de la última devolución, hay algo nuevo para revisar
  const reentregada = devolucion && new Date(entrega.actualizadaEn) > new Date(devolucion.actualizadaEn);
  const pendiente = !devolucion || reentregada;

  function manejarGuardada(entregaId, nuevaDevolucion) {
    onDevolucionGuardada(entregaId, nuevaDevolucion);
    setEditando(false);
  }

  return (
    <li className={`tarjeta entrega-curso ${pendiente ? 'entrega-curso--pendiente' : ''}`}>
      <header className="entrega-curso__encabezado">
        <div>
          <strong>{entrega.paciente}</strong>
          <span>{entrega.clase} · {formatearFechaHora(entrega.actualizadaEn)} h</span>
        </div>
        {pendiente && <span className="insignia insignia--aviso">{reentregada ? 'Reentregada' : 'Para revisar'}</span>}
      </header>

      <p className="entrega-curso__consigna">{entrega.consigna}</p>
      <p className="entrega-curso__respuesta">{entrega.respuesta}</p>

      {devolucion && !editando && (
        <div className={`devolucion devolucion--${devolucion.resultado}`}>
          <p className="devolucion__encabezado">
            <span className={`insignia ${devolucion.resultado === 'aprobada' ? 'insignia--ok' : 'insignia--aviso'}`}>
              {NOMBRES_RESULTADO[devolucion.resultado]}
            </span>
            <span>{devolucion.profesional} · {formatearFechaHora(devolucion.actualizadaEn)} h</span>
          </p>
          <p className="devolucion__comentario">{devolucion.comentario}</p>
          <button type="button" className="boton-texto boton-chico" onClick={() => setEditando(true)}>
            Editar devolución
          </button>
        </div>
      )}

      {editando && (
        <FormularioDevolucion
          entrega={entrega}
          onGuardada={manejarGuardada}
          onCancelar={devolucion ? () => setEditando(false) : null}
        />
      )}
    </li>
  );
}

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
      .catch((err) => setError(err.message))
      .finally(() => setCargando(false));
  }, [cursoId]);

  function actualizarDevolucion(entregaId, devolucion) {
    setEntregas((lista) => lista.map((e) => (e.id === entregaId ? { ...e, devolucion } : e)));
  }

  if (cargando) return <p>Cargando entregas…</p>;
  if (error) {
    return (
      <section className="entregas-curso">
        <Link to="/cursos-a-cargo" className="entregas-curso__volver">← Cursos a cargo</Link>
        <p className="mensaje-error">{error}</p>
      </section>
    );
  }

  const pendientes = entregas.filter(
    (e) => !e.devolucion || new Date(e.actualizadaEn) > new Date(e.devolucion.actualizadaEn)
  ).length;

  return (
    <section className="entregas-curso">
      <Link to="/cursos-a-cargo" className="entregas-curso__volver">← Cursos a cargo</Link>

      <header className="encabezado-pagina">
        <div>
          <p className="etiqueta-seccion">Entregas</p>
          <h1>{curso.titulo}</h1>
          <p>{entregas.length} entrega(s) en total.</p>
        </div>
        {pendientes > 0 ? (
          <span className="insignia insignia--aviso">{pendientes} para revisar</span>
        ) : (
          entregas.length > 0 && <span className="insignia insignia--ok">Todo revisado</span>
        )}
      </header>

      {entregas.length === 0 ? (
        <div className="tarjeta vacio">
          <Inbox size={32} aria-hidden="true" />
          <p>Todavía no hay entregas.</p>
        </div>
      ) : (
        <ul className="entregas-curso__lista">
          {entregas.map((e) => (
            <TarjetaEntrega key={e.id} entrega={e} onDevolucionGuardada={actualizarDevolucion} />
          ))}
        </ul>
      )}
    </section>
  );
}

export default EntregasCurso;