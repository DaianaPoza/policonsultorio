import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { obtenerTurno, reprogramarTurno } from '../../servicios/turnos.js';
import { listarProfesionales, obtenerHorarios } from '../../servicios/agenda.js';
import {
  fechaHoyArgentina,
  formatearFechaCorta,
  formatearFechaHora,
  formatearFechaLarga,
  nombresDeDias,
  proximasFechas,
} from '../../utilidades/fechas.js';
import GrillaHorarios from '../../componentes/grillaHorarios/grillaHorarios.jsx';
import '../sacarTurno/sacarTurno.css'; // reutilizamos los estilos de los botones de fecha
import './reprogramarTurno.css';

const DIAS_MAXIMOS_ANTICIPACION = 60;
const CANTIDAD_FECHAS_A_MOSTRAR = 8;

function ReprogramarTurno() {
  const { turnoId } = useParams();
  const navigate = useNavigate();
  const hoy = fechaHoyArgentina();

  const [turno, setTurno] = useState(null);
  const [profesional, setProfesional] = useState(null); // trae los días de atención
  const [fecha, setFecha] = useState('');
  const [horarios, setHorarios] = useState(null);
  const [elegido, setElegido] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [buscando, setBuscando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [nuevoTurno, setNuevoTurno] = useState(null);

  // 1. Cargamos el turno y los días de atención de su profesional
  useEffect(() => {
    async function cargar() {
      try {
        const datosTurno = await obtenerTurno(turnoId);
        setTurno(datosTurno);
        const lista = await listarProfesionales(datosTurno.especialidadId);
        setProfesional(lista.find((p) => p.id === datosTurno.profesional.id) ?? null);
      } catch (err) {
        setError(err.message);
      } finally {
        setCargando(false);
      }
    }
    cargar();
  }, [turnoId]);

  async function buscarHorarios(fechaElegida) {
    setHorarios(null);
    setElegido(null);
    setBuscando(true);
    try {
      const respuesta = await obtenerHorarios(turno.profesional.id, fechaElegida);
      setHorarios(respuesta.horarios);
    } catch (err) {
      setError(err.message);
    } finally {
      setBuscando(false);
    }
  }

  function elegirFecha(fechaElegida) {
    setFecha(fechaElegida);
    setError('');
    buscarHorarios(fechaElegida);
  }

  // 2. Enviamos el horario nuevo; el servidor vuelve a verificar todo
  async function confirmar() {
    setGuardando(true);
    setError('');
    try {
      setNuevoTurno(await reprogramarTurno(turno.id, elegido.inicio));
    } catch (err) {
      const texto = err.detalles?.[0]?.mensaje || err.message;
      if (err.estado === 409 && fecha) {
        await buscarHorarios(fecha); // alguien lo ocupó antes: refrescamos la grilla
        setError(`${texto} La lista de horarios se actualizó.`);
      } else {
        setError(texto);
      }
    } finally {
      setGuardando(false);
    }
  }

  const volver = (
    <button type="button" className="reprogramar__volver" onClick={() => navigate(-1)}>
      ← Volver
    </button>
  );

  if (cargando) return <p>Cargando turno…</p>;
  if (!turno) {
    return (
      <section className="reprogramar">
        {volver}
        <p className="mensaje-error">{error}</p>
      </section>
    );
  }

  // 3. Pantalla de éxito
  if (nuevoTurno) {
    return (
      <section className="reprogramar">
        <h2>Turno reprogramado</h2>
        <div className="mensaje-ok" role="status">
          <p>
            <strong>Nuevo horario:</strong> {formatearFechaHora(nuevoTurno.inicio)} h
            <br />
            {nuevoTurno.profesional.nombre} — {nuevoTurno.especialidad}
          </p>
          <p>
            {nuevoTurno.emailEstado === 'enviado'
              ? 'Se envió un correo con la confirmación.'
              : 'El turno quedó reprogramado, pero no se pudo enviar el correo de confirmación.'}
          </p>
        </div>
        {volver}
      </section>
    );
  }

  const sePuedeReprogramar = turno.estado === 'reservado' && new Date(turno.inicio) > new Date();
  const fechasDisponibles = profesional
    ? proximasFechas(profesional.diasAtencion, hoy, CANTIDAD_FECHAS_A_MOSTRAR, DIAS_MAXIMOS_ANTICIPACION)
    : [];

  return (
    <section className="reprogramar">
      {volver}
      <h2>Reprogramar turno</h2>

      <div className="tarjeta reprogramar__actual">
        <p className="reprogramar__etiqueta">Turno actual · {turno.paciente.nombre}</p>
        <p>
          <strong>{formatearFechaHora(turno.inicio)} h</strong>
          <br />
          {turno.profesional.nombre} — {turno.especialidad}
        </p>
      </div>

      {!sePuedeReprogramar ? (
        <p className="aviso">Este turno ya no se puede reprogramar (fue cancelado, atendido o ya pasó).</p>
      ) : (
        <>
          <h3>1. Elegí el nuevo día</h3>
          {profesional ? (
            <>
              <p className="sacar-turno__ayuda">Atiende los {nombresDeDias(profesional.diasAtencion)}.</p>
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
          ) : (
            <p className="aviso">No se encontraron los días de atención de este profesional.</p>
          )}

          {buscando && <p>Buscando horarios…</p>}
          {horarios && horarios.length === 0 && <p className="aviso">No quedan horarios ese día. Probá otra fecha.</p>}
          {horarios && horarios.length > 0 && (
            <>
              <h3>2. Elegí el horario — {formatearFechaLarga(fecha)}</h3>
              <GrillaHorarios horarios={horarios} elegido={elegido} onElegir={setElegido} />
            </>
          )}

          {error && <p className="mensaje-error" role="alert">{error}</p>}

          {elegido && (
            <div className="tarjeta reprogramar__resumen">
              <p>
                Pasar a: <strong>{formatearFechaLarga(fecha)}, {elegido.hora} h</strong>
              </p>
              <button type="button" onClick={confirmar} disabled={guardando}>
                {guardando ? 'Reprogramando…' : 'Confirmar cambio'}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default ReprogramarTurno;