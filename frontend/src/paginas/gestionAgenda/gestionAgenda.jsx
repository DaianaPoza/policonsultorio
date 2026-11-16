import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import {
  obtenerMiAgenda,
  obtenerDisponibilidad,
  guardarDisponibilidad,
  listarBloqueos,
  crearBloqueo,
  eliminarBloqueo,
} from '../../servicios/gestionAgenda.js';
import { listarTodosLosProfesionales } from '../../servicios/admin.js';
import { useSesion } from '../../contexto/sesion/sesionContexto.js';
import { tieneRol } from '../../utilidades/roles.js';
import { fechaHoyArgentina, formatearFechaHora } from '../../utilidades/fechas.js';
import './gestionAgenda.css';

// Lunes primero, como en el calendario. diaSemana: 0 = domingo ... 6 = sábado
const DIAS = [
  { valor: 1, texto: 'Lunes' },
  { valor: 2, texto: 'Martes' },
  { valor: 3, texto: 'Miércoles' },
  { valor: 4, texto: 'Jueves' },
  { valor: 5, texto: 'Viernes' },
  { valor: 6, texto: 'Sábado' },
  { valor: 0, texto: 'Domingo' },
];
const DURACIONES = [10, 15, 20, 30, 40, 45, 60, 90];
const FRANJA_NUEVA = { diaSemana: 1, horaInicio: '09:00', horaFin: '13:00', duracionMin: 30 };

const posicionDia = (dia) => DIAS.findIndex((d) => d.valor === dia);
const ordenarFranjas = (franjas) =>
  [...franjas].sort((a, b) => posicionDia(a.diaSemana) - posicionDia(b.diaSemana) || a.horaInicio.localeCompare(b.horaInicio));
const aFechaArgentina = (fecha) => fecha.split('-').reverse().join('/');

// Convierte los "detalles" del servidor en texto. "bloques.1.horaFin" → "Franja 2: ..."
function textoDeError(err) {
  if (!err.detalles) return err.message;
  return err.detalles
    .map((d) => {
      const partes = d.campo.split('.');
      return partes[0] === 'bloques' && partes[1] !== undefined ? `Franja ${Number(partes[1]) + 1}: ${d.mensaje}` : d.mensaje;
    })
    .join(' · ');
}

/* ------------------------------------------------------------------
   Turnos ya reservados que quedaron afuera: NO se cancelan solos
------------------------------------------------------------------- */
function TurnosAfectados({ turnos, puedeReprogramar }) {
  if (!turnos || turnos.length === 0) return null;
  return (
    <div className="gestion-agenda__afectados" role="alert">
      <p>
        <strong>{turnos.length} turno(s) reservado(s) quedan fuera de la agenda.</strong> No se cancelaron: hay que avisar a
        cada paciente y reprogramar.
      </p>
      <ul>
        {turnos.map((t) => (
          <li key={t.id}>
            {formatearFechaHora(t.inicio)} h — {t.paciente.nombre} · Tel. {t.paciente.telefono || 'sin cargar'}
            {puedeReprogramar && (
              <>
                {' · '}
                <Link to={`/turnos/${t.id}/reprogramar`}>Reprogramar</Link>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------
   Horario semanal
------------------------------------------------------------------- */
function EditorFranjas({ profesionalId, franjasIniciales, puedeReprogramar }) {
  const [franjas, setFranjas] = useState(ordenarFranjas(franjasIniciales));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [afectados, setAfectados] = useState([]);

  function cambiar(indice, campo, valor) {
    const convertido = campo === 'horaInicio' || campo === 'horaFin' ? valor : Number(valor);
    setFranjas((actuales) => actuales.map((f, i) => (i === indice ? { ...f, [campo]: convertido } : f)));
    setMensaje('');
  }

  async function guardar() {
    setGuardando(true);
    setError('');
    setMensaje('');
    setAfectados([]);
    try {
      const respuesta = await guardarDisponibilidad(profesionalId, franjas);
      setFranjas(ordenarFranjas(respuesta.bloques));
      setAfectados(respuesta.turnosAfectados);
      setMensaje('Horario guardado.');
    } catch (err) {
      setError(textoDeError(err));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="tarjeta gestion-agenda__bloque">
      <h3>Horario semanal</h3>
      {franjas.length === 0 && <p className="aviso">No hay franjas cargadas: nadie puede sacar turno con este profesional.</p>}

      <ul className="gestion-agenda__franjas">
        {franjas.map((f, i) => (
          <li key={i} className="gestion-agenda__franja">
            <label>
              Día
              <select value={f.diaSemana} onChange={(e) => cambiar(i, 'diaSemana', e.target.value)}>
                {DIAS.map((d) => (
                  <option key={d.valor} value={d.valor}>{d.texto}</option>
                ))}
              </select>
            </label>
            <label>
              Desde
              <input type="time" step="300" value={f.horaInicio} onChange={(e) => cambiar(i, 'horaInicio', e.target.value)} />
            </label>
            <label>
              Hasta
              <input type="time" step="300" value={f.horaFin} onChange={(e) => cambiar(i, 'horaFin', e.target.value)} />
            </label>
            <label>
              Turnos de
              <select value={f.duracionMin} onChange={(e) => cambiar(i, 'duracionMin', e.target.value)}>
                {DURACIONES.map((m) => (
                  <option key={m} value={m}>{m} min</option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="boton-secundario gestion-agenda__quitar"
              aria-label={`Quitar franja ${i + 1}`}
              onClick={() => setFranjas((actuales) => actuales.filter((_, j) => j !== i))}
            >
              Quitar
            </button>
          </li>
        ))}
      </ul>

      <div className="gestion-agenda__botones">
        <button type="button" className="boton-secundario" onClick={() => setFranjas([...franjas, FRANJA_NUEVA])}>
          + Agregar franja
        </button>
        <button type="button" onClick={guardar} disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar horario'}
        </button>
      </div>

      <div aria-live="polite">
        {mensaje && <p className="mensaje-ok">{mensaje}</p>}
        {error && <p className="mensaje-error">{error}</p>}
      </div>
      <TurnosAfectados turnos={afectados} puedeReprogramar={puedeReprogramar} />
    </div>
  );
}

/* ------------------------------------------------------------------
   Bloqueos (vacaciones, congresos, feriados)
------------------------------------------------------------------- */
function EditorBloqueos({ profesionalId, bloqueosIniciales, puedeReprogramar }) {
  const hoy = fechaHoyArgentina();
  const [bloqueos, setBloqueos] = useState(bloqueosIniciales);
  const [nuevo, setNuevo] = useState({ desde: '', hasta: '', motivo: '' });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [afectados, setAfectados] = useState([]);

  function manejarCambio(e) {
    setNuevo({ ...nuevo, [e.target.name]: e.target.value });
  }

  async function crear(e) {
    e.preventDefault();
    setGuardando(true);
    setError('');
    setMensaje('');
    setAfectados([]);
    try {
      const creado = await crearBloqueo(profesionalId, nuevo);
      const { turnosAfectados, ...bloqueo } = creado;
      setBloqueos((actuales) => [...actuales, bloqueo].sort((a, b) => a.desde.localeCompare(b.desde)));
      setAfectados(turnosAfectados);
      setNuevo({ desde: '', hasta: '', motivo: '' });
      setMensaje('Bloqueo agregado. Esos días ya no se ofrecen para sacar turno.');
    } catch (err) {
      setError(textoDeError(err));
    } finally {
      setGuardando(false);
    }
  }

  async function quitar(bloqueo) {
    if (!window.confirm(`¿Quitar el bloqueo del ${aFechaArgentina(bloqueo.desde)} al ${aFechaArgentina(bloqueo.hasta)}?`)) return;
    setError('');
    setMensaje('');
    try {
      await eliminarBloqueo(profesionalId, bloqueo.id);
      setBloqueos((actuales) => actuales.filter((b) => b.id !== bloqueo.id));
      setMensaje('Bloqueo eliminado. Esos días vuelven a estar disponibles.');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="tarjeta gestion-agenda__bloque">
      <h3>Días sin atención</h3>
      <p className="gestion-agenda__ayuda">Vacaciones, congresos, feriados. El motivo es interno: los pacientes no lo ven.</p>

      {bloqueos.length === 0 ? (
        <p>No hay días bloqueados.</p>
      ) : (
        <ul className="gestion-agenda__bloqueos">
          {bloqueos.map((b) => (
            <li key={b.id}>
              <span>
                <strong>
                  {b.desde === b.hasta ? aFechaArgentina(b.desde) : `${aFechaArgentina(b.desde)} al ${aFechaArgentina(b.hasta)}`}
                </strong>{' '}
                · {b.motivo}
              </span>
              <button type="button" className="boton-secundario" onClick={() => quitar(b)}>Quitar</button>
            </li>
          ))}
        </ul>
      )}

      <form className="gestion-agenda__nuevo-bloqueo" onSubmit={crear} noValidate>
        <label>
          Desde
          <input type="date" name="desde" min={hoy} value={nuevo.desde} onChange={manejarCambio} />
        </label>
        <label>
          Hasta
          <input type="date" name="hasta" min={nuevo.desde || hoy} value={nuevo.hasta} onChange={manejarCambio} />
        </label>
        <label className="gestion-agenda__motivo">
          Motivo
          <input name="motivo" placeholder="Ej.: Congreso, vacaciones" value={nuevo.motivo} onChange={manejarCambio} />
        </label>
        <button type="submit" disabled={guardando || !nuevo.desde || !nuevo.hasta || !nuevo.motivo.trim()}>
          {guardando ? 'Guardando…' : 'Bloquear días'}
        </button>
      </form>

      <div aria-live="polite">
        {mensaje && <p className="mensaje-ok">{mensaje}</p>}
        {error && <p className="mensaje-error">{error}</p>}
      </div>
      <TurnosAfectados turnos={afectados} puedeReprogramar={puedeReprogramar} />
    </div>
  );
}

/* ------------------------------------------------------------------
   Panel de UN profesional: carga sus datos y muestra los dos editores
------------------------------------------------------------------- */
function PanelAgenda({ profesionalId, puedeReprogramar }) {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([obtenerDisponibilidad(profesionalId), listarBloqueos(profesionalId)])
      .then(([disponibilidad, bloqueos]) => setDatos({ franjas: disponibilidad.bloques, bloqueos }))
      .catch((err) => setError(err.message));
  }, [profesionalId]);

  if (error) return <p className="mensaje-error">{error}</p>;
  if (!datos) return <p>Cargando agenda…</p>;

  return (
    <>
      <EditorFranjas profesionalId={profesionalId} franjasIniciales={datos.franjas} puedeReprogramar={puedeReprogramar} />
      <EditorBloqueos profesionalId={profesionalId} bloqueosIniciales={datos.bloqueos} puedeReprogramar={puedeReprogramar} />
    </>
  );
}

/* ------------------------------------------------------------------
   Página: el profesional ve SU agenda; admin elige de quién
------------------------------------------------------------------- */
function GestionAgenda() {
  const { usuario } = useSesion();
  const esAdmin = tieneRol(usuario, 'admin');
  const esProfesional = tieneRol(usuario, 'profesional');

  const [profesionales, setProfesionales] = useState([]);
  const [profesionalId, setProfesionalId] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    async function cargar() {
      try {
        let elegido = '';
        if (esProfesional) elegido = (await obtenerMiAgenda()).profesionalId;
        if (esAdmin) {
          const lista = await listarTodosLosProfesionales();
          setProfesionales(lista);
          elegido = elegido || lista[0]?.id || '';
        }
        setProfesionalId(elegido);
      } catch (err) {
        setError(err.message);
      } finally {
        setCargando(false);
      }
    }
    cargar();
  }, [esAdmin, esProfesional]);

  return (
    <section className="gestion-agenda">
      <h2>{esAdmin ? 'Agendas de profesionales' : 'Mi disponibilidad'}</h2>
      {error && <p className="mensaje-error">{error}</p>}
      {cargando && <p>Cargando…</p>}

      {esAdmin && profesionales.length > 0 && (
        <label className="gestion-agenda__selector">
          Profesional
          <select value={profesionalId} onChange={(e) => setProfesionalId(e.target.value)}>
            {profesionales.map((p) => (
              <option key={p.id} value={p.id}>{p.nombre} ({p.matricula})</option>
            ))}
          </select>
        </label>
      )}

      {/* key: al cambiar de profesional, el panel se crea de cero con los datos nuevos */}
      {profesionalId && <PanelAgenda key={profesionalId} profesionalId={profesionalId} puedeReprogramar={esAdmin} />}
      {!cargando && !profesionalId && !error && <p>No hay profesionales activos.</p>}
    </section>
  );
}

export default GestionAgenda;