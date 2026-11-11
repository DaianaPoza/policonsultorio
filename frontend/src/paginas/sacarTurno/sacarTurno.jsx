import { useEffect, useState } from 'react';
import { listarEspecialidades, listarProfesionales, obtenerHorarios } from '../../servicios/agenda.js';
import {
  fechaHoyArgentina,
  formatearFechaLarga,
  formatearFechaCorta,
  nombresDeDias,
  proximasFechas,
} from '../../utilidades/fechas.js';
import GrillaHorarios from '../../componentes/grillaHorarios/grillaHorarios.jsx';
import './sacarTurno.css';

const DIAS_MAXIMOS_ANTICIPACION = 60; // el servidor aplica el mismo límite
const CANTIDAD_FECHAS_A_MOSTRAR = 8;

function SacarTurno() {
  const hoy = fechaHoyArgentina();

  const [especialidades, setEspecialidades] = useState([]);
  const [profesionales, setProfesionales] = useState([]);
  const [especialidadId, setEspecialidadId] = useState('');
  const [profesionalId, setProfesionalId] = useState('');
  const [fecha, setFecha] = useState('');
  const [horarios, setHorarios] = useState(null); // null = todavía no se buscó
  const [elegido, setElegido] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');

  // Al abrir la página: traer las especialidades
  useEffect(() => {
    listarEspecialidades()
      .then(setEspecialidades)
      .catch((err) => setError(err.message));
  }, []);

  // Busca horarios solo si ya hay profesional y fecha. Siempre limpia la elección anterior.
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

  // Paso 1: al cambiar la especialidad, se reinicia todo lo que depende de ella
  async function manejarEspecialidad(evento) {
    const id = evento.target.value;
    setEspecialidadId(id);
    setProfesionalId('');
    setProfesionales([]);
    setFecha('');
    buscarHorarios('', '');
    if (!id) return;
    try {
      setProfesionales(await listarProfesionales(id));
    } catch (err) {
      setError(err.message);
    }
  }

  // Paso 2: otro profesional puede atender otros días → se borra la fecha elegida
  function manejarProfesional(evento) {
    setProfesionalId(evento.target.value);
    setFecha('');
    buscarHorarios('', '');
  }

  // Paso 3
  function elegirFecha(fechaElegida) {
    setFecha(fechaElegida);
    buscarHorarios(profesionalId, fechaElegida);
  }

  const profesionalElegido = profesionales.find((p) => p.id === profesionalId);
  const especialidadElegida = especialidades.find((e) => String(e.id) === especialidadId);

  const fechasDisponibles = profesionalElegido
    ? proximasFechas(profesionalElegido.diasAtencion, hoy, CANTIDAD_FECHAS_A_MOSTRAR, DIAS_MAXIMOS_ANTICIPACION)
    : [];

  return (
    <section className="sacar-turno">
      <h2>Sacar turno</h2>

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

      {error && <p className="sacar-turno__error" role="alert">{error}</p>}

      {cargando && <p>Buscando horarios…</p>}

      {horarios && horarios.length === 0 && (
        <p className="sacar-turno__aviso">
          No quedan horarios disponibles ese día. Probá otra fecha.
        </p>
      )}

      {horarios && horarios.length > 0 && (
        <>
          <h3>4. Horarios disponibles — {formatearFechaLarga(fecha)}</h3>
          <GrillaHorarios horarios={horarios} elegido={elegido} onElegir={setElegido} />
        </>
      )}

      {elegido && (
        <div className="sacar-turno__resumen">
          <p>
            <strong>Turno elegido:</strong> {formatearFechaLarga(fecha)}, {elegido.hora} h
            <br />
            {profesionalElegido?.nombre} — {especialidadElegida?.nombre}
          </p>
          <button type="button" disabled>
            Confirmar reserva (disponible en la Etapa 5)
          </button>
        </div>
      )}
    </section>
  );
}

export default SacarTurno;