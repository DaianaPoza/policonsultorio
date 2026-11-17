import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Check, CircleCheck } from 'lucide-react';
import { listarEspecialidades, listarProfesionales, obtenerHorarios } from '../../servicios/agenda.js';
import { reservarTurno } from '../../servicios/turnos.js';
import { obtenerPaciente } from '../../servicios/pacientes.js';
import {
  fechaHoyArgentina,
  formatearFechaLarga,
  formatearFechaHora,
  nombresDeDias,
  proximasFechas,
} from '../../utilidades/fechas.js';
import { quitarFechasBloqueadas } from '../../utilidades/bloqueos.js';
import GrillaHorarios from '../../componentes/grillaHorarios/grillaHorarios.jsx';
import Calendario from '../../componentes/calendario/calendario.jsx';
import './sacarTurno.css';

const DIAS_MAXIMOS_ANTICIPACION = 60; // el servidor aplica el mismo límite
const CANTIDAD_FECHAS_A_MOSTRAR = 60; // todos los días de atención dentro del límite

// Título de cada paso: un círculo con el número, que pasa a ✓ cuando el paso está completo
function TituloPaso({ numero, titulo, completo }) {
  return (
    <h2 className={`paso__titulo ${completo ? 'paso__titulo--completo' : ''}`}>
      <span className="paso__numero" aria-hidden="true">
        {completo ? <Check size={14} strokeWidth={3} /> : numero}
      </span>
      {titulo}
    </h2>
  );
}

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

  // Enviar la reserva al servidor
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
      window.scrollTo({ top: 0, behavior: 'smooth' }); // la confirmación está arriba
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
    ? quitarFechasBloqueadas(
        proximasFechas(profesionalElegido.diasAtencion, hoy, CANTIDAD_FECHAS_A_MOSTRAR, DIAS_MAXIMOS_ANTICIPACION),
        profesionalElegido.bloqueos
      )
    : [];

  return (
    <section className="sacar-turno">
      {pacienteId && <Link to={`/pacientes/${pacienteId}`} className="sacar-turno__volver">← Volver a la ficha</Link>}

      <header className="encabezado-pagina">
        <div>
          <h1>Sacar turno</h1>
          <p>Elegí la especialidad, el profesional, el día y el horario.</p>
        </div>
      </header>

      {pacienteId && (
        <p className="aviso sacar-turno__para">
          Turno para: <strong>{paciente ? `${paciente.usuario.nombre} (DNI ${paciente.dni})` : '…'}</strong>
        </p>
      )}

      {/* ---------- Confirmación ---------- */}
      {reservaConfirmada && (
        <div className="tarjeta sacar-turno__confirmado" role="status">
          <CircleCheck size={28} className="sacar-turno__check" aria-hidden="true" />
          <div>
            <h2>¡Turno reservado!</h2>
            <p>
              <strong>{formatearFechaHora(reservaConfirmada.inicio)} h</strong> · {reservaConfirmada.profesional.nombre} (
              {reservaConfirmada.especialidad})
            </p>
            <p className="sacar-turno__correo">
              {reservaConfirmada.emailEstado === 'enviado'
                ? pacienteId
                  ? 'Se le envió un correo de confirmación al paciente.'
                  : 'Te enviamos un correo de confirmación.'
                : pacienteId
                  ? 'No se pudo enviar el correo: avisale al paciente por teléfono.'
                  : 'No pudimos enviarte el correo, pero el turno quedó reservado.'}
            </p>
            <Link to={pacienteId ? `/pacientes/${pacienteId}` : '/turnos/mios'} className="boton-enlace boton-enlace--secundario boton-enlace--chico">
              {pacienteId ? 'Volver a la ficha del paciente' : 'Ver mis turnos'}
            </Link>
          </div>
        </div>
      )}

      {error && <p className="mensaje-error" role="alert">{error}</p>}

      <div className="sacar-turno__pasos">
        {/* ---------- Pasos 1 y 2 ---------- */}
        <div className="tarjeta paso paso--ancho">
          <div className="paso__dos-columnas">
            <div className="paso__bloque">
              <TituloPaso numero={1} titulo="Especialidad" completo={Boolean(especialidadId)} />
              <select value={especialidadId} onChange={manejarEspecialidad} aria-label="Especialidad">
                <option value="">Elegí una especialidad</option>
                {especialidades.map((e) => (
                  <option key={e.id} value={e.id}>{e.nombre}</option>
                ))}
              </select>
            </div>
            <div className="paso__bloque">
              <TituloPaso numero={2} titulo="Profesional" completo={Boolean(profesionalId)} />
              <select value={profesionalId} onChange={manejarProfesional} disabled={!especialidadId} aria-label="Profesional">
                <option value="">{especialidadId ? 'Elegí un profesional' : 'Primero elegí la especialidad'}</option>
                {profesionales.map((p) => (
                  <option key={p.id} value={p.id}>{p.nombre} ({p.matricula})</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* ---------- Paso 3: día ---------- */}
        <div className="tarjeta paso">
          <TituloPaso numero={3} titulo="Día" completo={Boolean(fecha)} />
          {!profesionalElegido && <p className="paso__ayuda">Elegí un profesional para ver sus días de atención.</p>}
          {profesionalElegido && fechasDisponibles.length === 0 && (
            <p className="aviso">Este profesional no tiene días disponibles por ahora.</p>
          )}
          {profesionalElegido && fechasDisponibles.length > 0 && (
            <>
              <p className="paso__ayuda">Atiende los {nombresDeDias(profesionalElegido.diasAtencion)}.</p>
              <Calendario key={profesionalId} fechasHabilitadas={fechasDisponibles} seleccionada={fecha} onElegir={elegirFecha} />
            </>
          )}
        </div>

        {/* ---------- Paso 4: horario y confirmación ---------- */}
        <div className="tarjeta paso">
          <TituloPaso numero={4} titulo="Horario" completo={Boolean(elegido)} />
          {!fecha && <p className="paso__ayuda">Elegí un día en el calendario.</p>}
          {cargando && <p className="paso__ayuda">Buscando horarios…</p>}
          {horarios && horarios.length === 0 && <p className="aviso">No quedan horarios ese día. Probá otra fecha.</p>}
          {horarios && horarios.length > 0 && (
            <>
              <p className="paso__ayuda">{formatearFechaLarga(fecha)}</p>
              <GrillaHorarios horarios={horarios} elegido={elegido} onElegir={elegirHorario} />
            </>
          )}

          {elegido && (
            <div className="sacar-turno__resumen">
              <p>
                <strong>{formatearFechaLarga(fecha)}, {elegido.hora} h</strong>
                <br />
                {profesionalElegido?.nombre} · {especialidadElegida?.nombre}
              </p>
              <button type="button" onClick={confirmarReserva} disabled={reservando}>
                {reservando ? 'Reservando…' : 'Confirmar turno'}
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export default SacarTurno;