import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { obtenerPaciente, editarPaciente } from '../../servicios/pacientes.js';
import { listarTurnosDePaciente, cancelarTurno } from '../../servicios/turnos.js';
import { formatearFecha, formatearFechaHora } from '../../utilidades/fechas.js';
import './fichaPaciente.css';

const NOMBRES_ESTADO = {
  reservado: 'Reservado',
  cancelado: 'Cancelado',
  atendido: 'Atendido',
  ausente: 'Ausente',
};

/* Formulario para editar los datos administrativos de la ficha */
function FormularioFicha({ paciente, onGuardado, onCancelar }) {
  const [valores, setValores] = useState({
    nombre: paciente.usuario.nombre,
    dni: paciente.dni,
    fechaNacimiento: paciente.fechaNacimiento.slice(0, 10), // "AAAA-MM-DD" para el campo date
    telefono: paciente.telefono ?? '',
  });
  const [errores, setErrores] = useState({}); // un mensaje por campo, si el servidor los manda
  const [errorGeneral, setErrorGeneral] = useState('');
  const [guardando, setGuardando] = useState(false);

  function manejarCambio(e) {
    setValores({ ...valores, [e.target.name]: e.target.value });
  }

  async function manejarEnvio(e) {
    e.preventDefault();
    setGuardando(true);
    setErrores({});
    setErrorGeneral('');
    try {
      onGuardado(await editarPaciente(paciente.id, valores));
    } catch (err) {
      if (err.detalles) setErrores(Object.fromEntries(err.detalles.map((d) => [d.campo, d.mensaje])));
      setErrorGeneral(err.message);
    } finally {
      setGuardando(false);
    }
  }

  // Campo con su etiqueta y, si hay, su mensaje de error debajo
  function campo(nombre, etiqueta, tipo = 'text') {
    return (
      <label>
        {etiqueta}
        <input
          name={nombre}
          type={tipo}
          value={valores[nombre]}
          onChange={manejarCambio}
          aria-invalid={Boolean(errores[nombre])}
        />
        {errores[nombre] && <span className="ficha-paciente__error-campo">{errores[nombre]}</span>}
      </label>
    );
  }

  return (
    <form className="ficha-paciente__formulario" onSubmit={manejarEnvio} noValidate>
      {campo('nombre', 'Nombre y apellido')}
      {campo('dni', 'DNI')}
      {campo('fechaNacimiento', 'Fecha de nacimiento', 'date')}
      {campo('telefono', 'Teléfono', 'tel')}
      <p className="ficha-paciente__ayuda">El email de acceso no se edita desde acá.</p>
      {errorGeneral && <p className="mensaje-error" role="alert">{errorGeneral}</p>}
      <div className="ficha-paciente__botones">
        <button type="submit" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar cambios'}</button>
        <button type="button" className="boton-secundario" onClick={onCancelar}>Cancelar</button>
      </div>
    </form>
  );
}

function FichaPaciente() {
  const { pacienteId } = useParams();
  const [paciente, setPaciente] = useState(null);
  const [turnos, setTurnos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [editando, setEditando] = useState(false);
  const [cancelandoId, setCancelandoId] = useState(null);
  const [ahora] = useState(() => new Date());

  useEffect(() => {
    // Pedimos la ficha y los turnos a la vez
    Promise.all([obtenerPaciente(pacienteId), listarTurnosDePaciente(pacienteId)])
      .then(([datosPaciente, datosTurnos]) => {
        setPaciente(datosPaciente);
        setTurnos(datosTurnos);
      })
      .catch((err) => setError(err.message))
      .finally(() => setCargando(false));
  }, [pacienteId]);

  async function cancelar(turno) {
    const confirmado = window.confirm(
      `¿Cancelar el turno del ${formatearFechaHora(turno.inicio)} con ${turno.profesional.nombre}?`
    );
    if (!confirmado) return;

    setCancelandoId(turno.id);
    setError('');
    setMensaje('');
    try {
      const actualizado = await cancelarTurno(turno.id);
      setTurnos((actuales) => actuales.map((t) => (t.id === actualizado.id ? actualizado : t)));
      setMensaje('Turno cancelado.');
    } catch (err) {
      setError(err.message);
    } finally {
      setCancelandoId(null);
    }
  }

  if (cargando) return <p>Cargando ficha…</p>;
  if (!paciente) {
    return (
      <section>
        <p className="mensaje-error">{error}</p>
        <Link to="/pacientes">← Volver a pacientes</Link>
      </section>
    );
  }

  // El servidor los manda del más nuevo al más viejo
  const proximos = turnos.filter((t) => t.estado === 'reservado' && new Date(t.inicio) > ahora).reverse();
  const anteriores = turnos.filter((t) => !proximos.includes(t));

  return (
    <section className="ficha-paciente">
      <Link to="/pacientes">← Pacientes</Link>

      <div className="ficha-paciente__encabezado">
        <h2>{paciente.usuario.nombre}</h2>
        <Link to={`/pacientes/${paciente.id}/turno-nuevo`} className="ficha-paciente__sacar">
          + Sacar turno
        </Link>
      </div>

      <div aria-live="polite">
        {mensaje && <p className="mensaje-ok">{mensaje}</p>}
        {error && <p className="mensaje-error">{error}</p>}
      </div>

      {/* ----- Datos ----- */}
      <div className="tarjeta">
        {editando ? (
          <FormularioFicha
            paciente={paciente}
            onGuardado={(actualizado) => {
              setPaciente(actualizado);
              setEditando(false);
              setMensaje('Datos actualizados.');
            }}
            onCancelar={() => setEditando(false)}
          />
        ) : (
          <>
            <dl className="ficha-paciente__datos">
              <div><dt>DNI</dt><dd>{paciente.dni}</dd></div>
              <div><dt>Nacimiento</dt><dd>{formatearFecha(paciente.fechaNacimiento)}</dd></div>
              <div><dt>Teléfono</dt><dd>{paciente.telefono || '—'}</dd></div>
              <div><dt>Email</dt><dd>{paciente.usuario.email}</dd></div>
            </dl>
            <button
              type="button"
              className="boton-secundario"
              onClick={() => {
                setMensaje('');
                setEditando(true);
              }}
            >
              Editar datos
            </button>
          </>
        )}
      </div>

      {/* ----- Turnos ----- */}
      <h3>Próximos turnos</h3>
      {proximos.length === 0 ? (
        <p>No tiene turnos próximos.</p>
      ) : (
        <ul className="ficha-paciente__turnos">
          {proximos.map((t) => (
            <li key={t.id} className="ficha-paciente__turno">
              <div>
                <strong>{formatearFechaHora(t.inicio)} h</strong>
                <br />
                {t.profesional.nombre} — {t.especialidad}
              </div>
              <div className="ficha-paciente__botones">
                <Link to={`/turnos/${t.id}/reprogramar`}>Reprogramar</Link>
                <button
                  type="button"
                  className="boton-peligro"
                  onClick={() => cancelar(t)}
                  disabled={cancelandoId === t.id}
                >
                  {cancelandoId === t.id ? 'Cancelando…' : 'Cancelar'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <h3>Turnos anteriores y cancelados</h3>
      {anteriores.length === 0 ? (
        <p>No hay turnos anteriores.</p>
      ) : (
        <ul className="ficha-paciente__turnos">
          {anteriores.map((t) => (
            <li key={t.id} className="ficha-paciente__turno ficha-paciente__turno--pasado">
              <div>
                <strong>{formatearFechaHora(t.inicio)} h</strong>
                <br />
                {t.profesional.nombre} — {t.especialidad}
              </div>
              <span className={`ficha-paciente__estado ficha-paciente__estado--${t.estado}`}>
                {NOMBRES_ESTADO[t.estado]}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default FichaPaciente;