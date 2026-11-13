import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { obtenerCurso, listarEntregasCurso, guardarDevolucion } from '../../servicios/cursos.js';
import { formatearFechaHora } from '../../utilidades/fechas.js';
import './entregasCurso.css';

const NOMBRES_RESULTADO = { aprobada: 'Aprobada', rehacer: 'Rehacer' };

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
      <div className="devolucion-form__fila">
        <select value={resultado} onChange={(e) => setResultado(e.target.value)}>
          <option value="aprobada">Aprobada</option>
          <option value="rehacer">Rehacer</option>
        </select>
        <button type="submit" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar devolución'}</button>
        {onCancelar && (
          <button type="button" className="devolucion-form__cancelar" onClick={onCancelar}>Cancelar</button>
        )}
      </div>
      {error && <p className="devolucion-form__error">{error}</p>}
    </form>
  );
}

function TarjetaEntrega({ entrega, onDevolucionGuardada }) {
  const [editando, setEditando] = useState(!entrega.devolucion);
  const { devolucion } = entrega;

  // Si el paciente volvió a entregar DESPUÉS de la última devolución, hay algo nuevo para revisar
  const reentregada = devolucion && new Date(entrega.actualizadaEn) > new Date(devolucion.actualizadaEn);

  function manejarGuardada(entregaId, nuevaDevolucion) {
    onDevolucionGuardada(entregaId, nuevaDevolucion);
    setEditando(false);
  }

  return (
    <li className={`entrega-curso ${!devolucion || reentregada ? 'entrega-curso--pendiente' : ''}`}>
      <p className="entrega-curso__encabezado">
        <strong>{entrega.paciente}</strong> · {entrega.clase} · {formatearFechaHora(entrega.actualizadaEn)} h
        {reentregada && <span className="entrega-curso__aviso"> · Reentregada después de la devolución</span>}
      </p>
      <p className="entrega-curso__consigna">{entrega.consigna}</p>
      <p className="entrega-curso__respuesta">{entrega.respuesta}</p>

      {devolucion && !editando && (
        <div className={`devolucion devolucion--${devolucion.resultado}`}>
          <p className="devolucion__encabezado">
            <strong>{NOMBRES_RESULTADO[devolucion.resultado]}</strong> · {devolucion.profesional} ·{' '}
            {formatearFechaHora(devolucion.actualizadaEn)} h
          </p>
          <p className="devolucion__comentario">{devolucion.comentario}</p>
          <button type="button" className="devolucion__editar" onClick={() => setEditando(true)}>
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
      <section>
        <h2>Entregas</h2>
        <p className="entregas-curso__error">{error}</p>
        <Link to="/cursos-a-cargo">← Cursos a cargo</Link>
      </section>
    );
  }

  const pendientes = entregas.filter(
    (e) => !e.devolucion || new Date(e.actualizadaEn) > new Date(e.devolucion.actualizadaEn)
  ).length;

  return (
    <section className="entregas-curso">
      <Link to="/cursos-a-cargo">← Cursos a cargo</Link>
      <h2>Entregas · {curso.titulo}</h2>
      <p>
        {entregas.length} entrega(s) · <strong>{pendientes} para revisar</strong>
      </p>

      {entregas.length === 0 ? (
        <p>Todavía no hay entregas.</p>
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