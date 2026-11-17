import { useEffect, useState } from 'react';
import { UserPlus, Users } from 'lucide-react';
import { listarCatalogo, listarInscripciones, inscribirPaciente, registrarPago } from '../../servicios/cursos.js';
import { listarPacientes } from '../../servicios/pacientes.js';
import { formatearPesos } from '../../utilidades/dinero.js';
import './inscripciones.css';

const NOMBRES_ESTADO = { pendiente_pago: 'Pendiente de pago', activa: 'Activa', cancelada: 'Cancelada' };

// Una inscripción, con su barra de pago y su propio formulario
function FilaInscripcion({ inscripcion, precio, onActualizada }) {
  const saldo = Math.max(0, precio - inscripcion.totalPagado);
  const porcentaje = precio > 0 ? Math.min(100, Math.round((inscripcion.totalPagado / precio) * 100)) : 100;
  const [monto, setMonto] = useState(String(saldo));
  const [medio, setMedio] = useState('efectivo');
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  async function manejarPago(evento) {
    evento.preventDefault();
    setError('');
    setGuardando(true);
    try {
      const resultado = await registrarPago(inscripcion.id, Number(monto), medio);
      onActualizada(inscripcion.id, { estado: resultado.estado, totalPagado: resultado.totalPagado });
      setMonto(String(resultado.saldo));
    } catch (err) {
      setError(err.detalles?.[0]?.mensaje || err.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <li className={`fila-inscripcion fila-inscripcion--${inscripcion.estado}`}>
      <div className="fila-inscripcion__cabecera">
        <div className="fila-inscripcion__datos">
          <strong>{inscripcion.paciente.nombre}</strong>
          <span>DNI {inscripcion.paciente.dni}</span>
        </div>
        <span className={`estado estado--${inscripcion.estado}`}>{NOMBRES_ESTADO[inscripcion.estado]}</span>
      </div>

      <div className="fila-inscripcion__pagos">
        <div className="fila-inscripcion__barra" role="img" aria-label={`Pagado ${porcentaje}%`}>
          <span style={{ width: `${porcentaje}%` }} />
        </div>
        <span className="fila-inscripcion__montos">
          {formatearPesos(inscripcion.totalPagado)} de {formatearPesos(precio)}
          {saldo > 0 && <> · <strong>saldo {formatearPesos(saldo)}</strong></>}
        </span>
      </div>

      {inscripcion.estado === 'pendiente_pago' && (
        <form className="fila-inscripcion__pago" onSubmit={manejarPago} noValidate>
          <label>
            Monto
            <input type="number" min="1" step="1" value={monto} onChange={(e) => setMonto(e.target.value)} />
          </label>
          <label>
            Medio
            <select value={medio} onChange={(e) => setMedio(e.target.value)}>
              <option value="efectivo">Efectivo</option>
              <option value="transferencia">Transferencia</option>
              <option value="tarjeta">Tarjeta</option>
            </select>
          </label>
          <button type="submit" disabled={guardando}>{guardando ? 'Registrando…' : 'Registrar pago'}</button>
          {error && <p className="mensaje-error fila-inscripcion__error">{error}</p>}
        </form>
      )}
    </li>
  );
}

function Inscripciones() {
  const [cursos, setCursos] = useState([]);
  const [pacientes, setPacientes] = useState([]);
  const [cursoId, setCursoId] = useState('');
  const [inscripciones, setInscripciones] = useState([]);
  const [pacienteId, setPacienteId] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([listarCatalogo(), listarPacientes()])
      .then(([listaCursos, listaPacientes]) => {
        setCursos(listaCursos);
        setPacientes(listaPacientes);
      })
      .catch((err) => setError(err.message));
  }, []);

  async function elegirCurso(evento) {
    const id = evento.target.value;
    setCursoId(id);
    setInscripciones([]);
    setMensaje('');
    setError('');
    if (!id) return;
    try {
      setInscripciones(await listarInscripciones(id));
    } catch (err) {
      setError(err.message);
    }
  }

  async function inscribir(evento) {
    evento.preventDefault();
    setMensaje('');
    setError('');
    try {
      await inscribirPaciente(cursoId, pacienteId);
      setInscripciones(await listarInscripciones(cursoId));
      setPacienteId('');
      setMensaje('Paciente inscripto. La inscripción queda pendiente hasta cubrir el pago.');
    } catch (err) {
      setError(err.message);
    }
  }

  function actualizarInscripcion(id, cambios) {
    setInscripciones((lista) => lista.map((i) => (i.id === id ? { ...i, ...cambios } : i)));
  }

  const curso = cursos.find((c) => c.id === cursoId);
  const yaInscriptos = new Set(inscripciones.map((i) => i.paciente.id));
  const pacientesDisponibles = pacientes.filter((p) => !yaInscriptos.has(p.id));
  const activas = inscripciones.filter((i) => i.estado === 'activa').length;

  return (
    <section className="inscripciones">
      <header className="encabezado-pagina">
        <div>
          <h1>Inscripciones</h1>
          <p>Inscribí pacientes a los cursos y registrá sus pagos. El acceso se habilita al cubrir el precio.</p>
        </div>
      </header>

      <div className="tarjeta inscripciones__controles">
        <label>
          Curso
          <select value={cursoId} onChange={elegirCurso}>
            <option value="">Elegí un curso</option>
            {cursos.map((c) => (
              <option key={c.id} value={c.id}>{c.titulo} ({formatearPesos(c.precio)})</option>
            ))}
          </select>
        </label>

        {curso && (
          <form className="inscripciones__nueva" onSubmit={inscribir}>
            <label>
              Inscribir paciente
              <select value={pacienteId} onChange={(e) => setPacienteId(e.target.value)}>
                <option value="">Elegí un paciente</option>
                {pacientesDisponibles.map((p) => (
                  <option key={p.id} value={p.id}>{p.usuario.nombre} (DNI {p.dni})</option>
                ))}
              </select>
            </label>
            <button type="submit" disabled={!pacienteId}>
              <UserPlus size={18} aria-hidden="true" /> Inscribir
            </button>
          </form>
        )}
      </div>

      <div aria-live="polite" className="inscripciones__mensajes">
        {mensaje && <p className="mensaje-ok">{mensaje}</p>}
        {error && <p className="mensaje-error">{error}</p>}
      </div>

      {curso && (
        <div className="tarjeta">
          <div className="inscripciones__titulo-lista">
            <h2>Inscriptos</h2>
            <span className="inscripciones__conteo">{inscripciones.length} en total · {activas} activas</span>
          </div>
          {inscripciones.length === 0 ? (
            <div className="vacio">
              <Users size={32} aria-hidden="true" />
              <p>Todavía no hay inscriptos en este curso.</p>
            </div>
          ) : (
            <ul className="inscripciones__lista">
              {inscripciones.map((i) => (
                <FilaInscripcion key={i.id} inscripcion={i} precio={curso.precio} onActualizada={actualizarInscripcion} />
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

export default Inscripciones;