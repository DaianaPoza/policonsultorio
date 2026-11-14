import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { listarMisTurnos, cancelarTurno } from '../../servicios/turnos.js';
import { formatearFechaHora } from '../../utilidades/fechas.js';
import './misTurnos.css';

const NOMBRES_ESTADO = {
  reservado: 'Reservado',
  cancelado: 'Cancelado',
  atendido: 'Atendido',
  ausente: 'Ausente',
};

function TarjetaTurno({ turno, onCancelar, cancelando }) {
  return (
    <li className="tarjeta-turno">
      <div>
        <strong>{formatearFechaHora(turno.inicio)} h</strong>
        <br />
        {turno.profesional.nombre} — {turno.especialidad}
      </div>
      <span className={`tarjeta-turno__estado tarjeta-turno__estado--${turno.estado}`}>
        {NOMBRES_ESTADO[turno.estado]}
      </span>

      {onCancelar && <Link to={`/turnos/${turno.id}/reprogramar`}>Reprogramar</Link>}

      {onCancelar && (
        <button type="button" className="tarjeta-turno__cancelar" onClick={() => onCancelar(turno)} disabled={cancelando}>
          {cancelando ? 'Cancelando…' : 'Cancelar'}
        </button>
      )}
    </li>
  );
}

function MisTurnos() {
  const [turnos, setTurnos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [cancelandoId, setCancelandoId] = useState(null);
  const [ahora] = useState(() => new Date()); // momento en que se abrió la página

  useEffect(() => {
    listarMisTurnos()
      .then(setTurnos)
      .catch((err) => setError(err.message))
      .finally(() => setCargando(false));
  }, []);

  async function cancelar(turno) {
    const confirmado = window.confirm(
      `¿Cancelar el turno del ${formatearFechaHora(turno.inicio)} con ${turno.profesional.nombre}?`
    );
    if (!confirmado) return;

    setCancelandoId(turno.id);
    setError('');
    try {
      const actualizado = await cancelarTurno(turno.id);
      // Reemplazamos ese turno en la lista con la versión que devolvió el servidor
      setTurnos((actuales) => actuales.map((t) => (t.id === actualizado.id ? actualizado : t)));
    } catch (err) {
      setError(err.message);
    } finally {
      setCancelandoId(null);
    }
  }

  if (cargando) return <p>Cargando tus turnos…</p>;

  const proximos = turnos.filter((t) => t.estado === 'reservado' && new Date(t.inicio) > ahora);
  const historial = turnos.filter((t) => !proximos.includes(t)).reverse(); // los más recientes primero

  return (
    <section className="mis-turnos">
      <h2>Mis turnos</h2>
      {error && <p className="mis-turnos__error" role="alert">{error}</p>}

      <h3>Próximos</h3>
      {proximos.length === 0 ? (
        <p>
          No tenés turnos próximos. <Link to="/turnos/nuevo">Sacar un turno</Link>
        </p>
      ) : (
        <ul className="mis-turnos__lista">
          {proximos.map((t) => (
            <TarjetaTurno key={t.id} turno={t} onCancelar={cancelar} cancelando={cancelandoId === t.id} />
          ))}
        </ul>
      )}

      <h3>Historial</h3>
      {historial.length === 0 ? (
        <p>Todavía no hay turnos en tu historial.</p>
      ) : (
        <ul className="mis-turnos__lista">
          {historial.map((t) => (
            <TarjetaTurno key={t.id} turno={t} />
          ))}
        </ul>
      )}
    </section>
  );
}

export default MisTurnos;