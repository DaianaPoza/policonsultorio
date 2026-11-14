import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { listarEspecialidades, listarProfesionales, obtenerHorarios } from '../../servicios/agenda.js';
import { reservarTurno } from '../../servicios/turnos.js';
import { obtenerPaciente } from '../../servicios/pacientes.js';
import {
  fechaHoyArgentina,
  formatearFechaLarga,
  formatearFechaCorta,
  formatearFechaHora,
  nombresDeDias,
  proximasFechas,
} from '../../utilidades/fechas.js';
import GrillaHorarios from '../../componentes/grillaHorarios/grillaHorarios.jsx';
import './sacarTurno.css';

const DIAS_MAXIMOS_ANTICIPACION = 60; // el servidor aplica el mismo límite
const CANTIDAD_FECHAS_A_MOSTRAR = 8;

// La misma pantalla sirve para dos casos:
//   · /turnos/nuevo                     → el paciente saca un turno para sí mismo
//   · /pacientes/:pacienteId/turno-nuevo → recepción/admin saca un turno para ese paciente
function SacarTurno() {
  const { pacienteId } = useParams(); // undefined cuando lo usa el propio paciente
  const hoy = fechaHoyArgentina();

  const [paciente, setPaciente] = useState(null);
  const [especialidades, setEspecialidades] = useState([]);
  const [profesionales, setProfesionales] = useState([]);
  const [especialidadId, setEspecialidadId] = useState('');
  const [profesionalId, setProfesionalId] = useState('');
  const [fecha, setFecha] = useState('');
  const [horarios, setHorarios] = useState(null); // null = todavía no se buscó
  const [elegido, setElegido] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [reservando, setReservando] = useState(false);
  const [reservaConfirmada, setReservaConfirmada] = useState(null);

  useEffect(() => {
    listarEspecialidades()
      .then(setEspecialidades)
      .catch((err) => setError(err.message));
  }, []);

  // Si el turno es para otra persona, traemos su nombre para mostrarlo arriba
  useEffect(() => {
    if (!pacienteId) return;
    obtenerPaciente(pacienteId)
      .then(setPaciente)
      .catch((err) => setError(err.message));
  }, [pacienteId]);

  async function buscarHorarios(idProfesional, fechaElegida) {
    setHorarios(null);
    setElegido(null);
    setError('');
    if (!idProfesional || !fechaElegida) return;

    setCargando(true);
    try {
      const respuesta = await obtenerHorarios(idProfesional, fechaElegida);
      setHorarios(respuesta.horarios);
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }

  async function manejarEspecialidad(evento) {
    const id = evento.target.value;
    setEspecialidadId(id);
    setProfesionalId('');
    setProfesionales([]);
    setFecha('');
    setReservaConfirmada(null);
    buscarHorarios('', '');
    if (!id) return;
    try {
      setProfesionales(await listarProfesionales(id));
    } catch (err) {
      setError(err.message);
    }
  }

  function manejarProfesional(evento) {
    setProfesionalId(evento.target.value);
    setFecha('');
    setReservaConfirmada(null);
    buscarHorarios('', '');
  }

  function elegirFecha(fechaElegida) {
    setFecha(fechaElegida);
    setReservaConfirmada(null);
    buscarHorarios(profesionalId, fechaElegida);
  }

  function elegirHorario(horario) {
    setElegido(horario);
    setReservaConfirmada(null);
    setError('');
  }

  // Paso 5: enviar la reserva al servidor
  async function confirmarReserva() {
    setReservando(true);
    setError('');
    try {
      const turno = await reservarTurno({
        pacienteId, // si es undefined, JSON.stringify lo omite y el servidor usa la sesión
        profesionalId,
        especialidadId: Number(especialidadId),
        inicio: elegido.inicio,
      });
      await buscarHorarios(profesionalId, fecha); // el horario reservado desaparece de la grilla
      setReservaConfirmada(turno);
    } catch (err) {
      if (err.estado === 409) {
        // Alguien lo reservó antes: actualizamos la grilla para que no vuelva a elegirlo
        await buscarHorarios(profesionalId, fecha);
        setError(`${err.message} La lista de horarios se actualizó.`);
      } else {
        setError(err.detalles?.[0]?.mensaje || err.message);
      }
    } finally {
      setReservando(false);
    }
  }

  const profesionalElegido = profesionales.find((p) => p.id === profesionalId);
  const especialidadElegida = especialidades.find((e) => String(e.id) === especialidadId);

  const fechasDisponibles = profesionalElegido
    ? proximasFechas(profesionalElegido.diasAtencion, hoy, CANTIDAD_FECHAS_A_MOSTRAR, DIAS_MAXIMOS_ANTICIPACION)
    : [];

  return (
    <section className="sacar-turno">
      {pacienteId && <Link to={`/pacientes/${pacienteId}`}>← Volver a la ficha</Link>}
      <h2>Sacar turno</h2>

      {pacienteId && (
        <p className="aviso">
          Turno para: <strong>{paciente ? `${paciente.usuario.nombre} (DNI ${paciente.dni})` : '…'}</strong>
        </p>
      )}

      <div className="sacar-turno__pasos">
        <label>
          1. Especialidad
          <select value={especialidadId} onChange={manejarEspecialidad}>
            <option value="">Elegí una especialidad</option>
            {especialidades.map((e) => (
              <option key={e.id} value={e.id}>{e.nombre}</option>
            ))}
          </select>
        </label>

        <label>
          2. Profesional
          <select value={profesionalId} onChange={manejarProfesional} disabled={!especialidadId}>
            <option value="">Elegí un profesional</option>
            {profesionales.map((p) => (
              <option key={p.id} value={p.id}>{p.nombre} ({p.matricula})</option>
            ))}
          </select>
        </label>

        <div className="sacar-turno__paso">
          <span className="sacar-turno__titulo-paso">3. Fecha</span>

          {!profesionalElegido && <p className="sacar-turno__ayuda">Primero elegí un profesional.</p>}

          {profesionalElegido && fechasDisponibles.length === 0 && (
            <p className="sacar-turno__aviso">Este profesional no tiene días de atención cargados.</p>
          )}

          {profesionalElegido && fechasDisponibles.length > 0 && (
            <>
              <p className="sacar-turno__ayuda">
                Atiende los {nombresDeDias(profesionalElegido.diasAtencion)}.
              </p>
              <div className="sacar-turno__fechas">
                {fechasDisponibles.map((f) => (
                  <button
                    key={f}
                    type="button"
                    className={`sacar-turno__fecha ${f === fecha ? 'sacar-turno__fecha--elegida' : ''}`}
                    aria-pressed={f === fecha}
                    onClick={() => elegirFecha(f)}
                  >
                    {formatearFechaCorta(f)}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {reservaConfirmada && (
        <div className="sacar-turno__confirmado" role="status">
          <p>
            <strong>¡Turno reservado!</strong>
            <br />
            {formatearFechaHora(reservaConfirmada.inicio)} h — {reservaConfirmada.profesional.nombre} (
            {reservaConfirmada.especialidad})
          </p>
          {reservaConfirmada.emailEstado === 'enviado' ? (
            <p>{pacienteId ? 'Se le envió un correo de confirmación al paciente.' : 'Te enviamos un correo de confirmación.'}</p>
          ) : (
            <p className="sacar-turno__aviso-correo">
              {pacienteId
                ? 'El turno quedó reservado, pero no se pudo enviar el correo. Avisale al paciente por teléfono.'
                : 'Tu turno quedó reservado, pero no pudimos enviarte el correo de confirmación. Podés consultarlo cuando quieras en "Mis turnos".'}
            </p>
          )}
          {pacienteId ? (
            <Link to={`/pacientes/${pacienteId}`}>Volver a la ficha del paciente</Link>
          ) : (
            <Link to="/turnos/mios">Ver mis turnos</Link>
          )}
        </div>
      )}

      {error && <p className="sacar-turno__error" role="alert">{error}</p>}

      {cargando && <p>Buscando horarios…</p>}

      {horarios && horarios.length === 0 && (
        <p className="sacar-turno__aviso">No quedan horarios disponibles ese día. Probá otra fecha.</p>
      )}

      {horarios && horarios.length > 0 && (
        <>
          <h3>4. Horarios disponibles — {formatearFechaLarga(fecha)}</h3>
          <GrillaHorarios horarios={horarios} elegido={elegido} onElegir={elegirHorario} />
        </>
      )}

      {elegido && (
        <div className="sacar-turno__resumen">
          <p>
            <strong>Turno elegido:</strong> {formatearFechaLarga(fecha)}, {elegido.hora} h
            <br />
            {profesionalElegido?.nombre} — {especialidadElegida?.nombre}
          </p>
          <button type="button" onClick={confirmarReserva} disabled={reservando}>
            {reservando ? 'Reservando…' : 'Confirmar reserva'}
          </button>
        </div>
      )}
    </section>
  );
}

export default SacarTurno;