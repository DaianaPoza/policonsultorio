import { useEffect, useState } from 'react';
import { listarCatalogo, listarInscripciones, inscribirPaciente, registrarPago } from '../../servicios/cursos.js';
import { listarPacientes } from '../../servicios/pacientes.js';
import { formatearPesos } from '../../utilidades/dinero.js';
import './inscripciones.css';

const NOMBRES_ESTADO = { pendiente_pago: 'Pendiente de pago', activa: 'Activa', cancelada: 'Cancelada' };

// Una inscripción, con su propio formulario de pago
function FilaInscripcion({ inscripcion, precio, onActualizada }) {
  const saldo = Math.max(0, precio - inscripcion.totalPagado);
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
    <li className="fila-inscripcion">
      <div className="fila-inscripcion__datos">
        <strong>{inscripcion.paciente.nombre}</strong> · DNI {inscripcion.paciente.dni}
        <br />
        Pagado {formatearPesos(inscripcion.totalPagado)} de {formatearPesos(precio)}
        {saldo > 0 && <> · <strong>Saldo {formatearPesos(saldo)}</strong></>}
      </div>
      <span className={`fila-inscripcion__estado fila-inscripcion__estado--${inscripcion.estado}`}>
        {NOMBRES_ESTADO[inscripcion.estado]}
      </span>

      {inscripcion.estado === 'pendiente_pago' && (
        <form className="fila-inscripcion__pago" onSubmit={manejarPago} noValidate>
          <label>
            Monto $
            <input type="number" min="1" step="1" value={monto} onChange={(e) => setMonto(e.target.value)} />
          </label>
          <select value={medio} onChange={(e) => setMedio(e.target.value)}>
            <option value="efectivo">Efectivo</option>
            <option value="transferencia">Transferencia</option>
            <option value="tarjeta">Tarjeta</option>
          </select>
          <button type="submit" disabled={guardando}>{guardando ? 'Registrando…' : 'Registrar pago'}</button>
          {error && <p className="fila-inscripcion__error">{error}</p>}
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

  return (
    <section className="inscripciones">
      <h2>Inscripciones a cursos</h2>

      <label className="inscripciones__campo">
        Curso
        <select value={cursoId} onChange={elegirCurso}>
          <option value="">Elegí un curso</option>
          {cursos.map((c) => (
            <option key={c.id} value={c.id}>{c.titulo} ({formatearPesos(c.precio)})</option>
          ))}
        </select>
      </label>

      {mensaje && <p className="inscripciones__mensaje" role="status">{mensaje}</p>}
      {error && <p className="inscripciones__error" role="alert">{error}</p>}

      {curso && (
        <>
          <form className="inscripciones__nueva" onSubmit={inscribir}>
            <select value={pacienteId} onChange={(e) => setPacienteId(e.target.value)}>
              <option value="">Elegí un paciente para inscribir</option>
              {pacientesDisponibles.map((p) => (
                <option key={p.id} value={p.id}>{p.usuario.nombre} (DNI {p.dni})</option>
              ))}
            </select>
            <button type="submit" disabled={!pacienteId}>Inscribir</button>
          </form>

          <h3>Inscriptos ({inscripciones.length})</h3>
          {inscripciones.length === 0 ? (
            <p>Todavía no hay inscriptos en este curso.</p>
          ) : (
            <ul className="inscripciones__lista">
              {inscripciones.map((i) => (
                <FilaInscripcion key={i.id} inscripcion={i} precio={curso.precio} onActualizada={actualizarInscripcion} />
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

export default Inscripciones;