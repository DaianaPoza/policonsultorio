import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { CalendarPlus, CalendarX } from 'lucide-react';
import { listarMisTurnos, cancelarTurno } from '../../servicios/turnos.js';
import { formatearFechaHora, formatearHora } from '../../utilidades/fechas.js';
import BloqueFecha from '../../componentes/bloqueFecha/bloqueFecha.jsx';
import './misTurnos.css';

const NOMBRES_ESTADO = {
  reservado: 'Reservado',
  cancelado: 'Cancelado',
  atendido: 'Atendido',
  ausente: 'Ausente',
};

function TarjetaTurno({ turno, onCancelar, cancelando }) {
  return (
    <li className="turno">
      <BloqueFecha instante={turno.inicio} />
      <div className="turno__texto">
        <strong>{formatearHora(turno.inicio)} h · {turno.especialidad}</strong>
        <span>{turno.profesional.nombre}</span>
      </div>
      <span className={`estado estado--${turno.estado}`}>{NOMBRES_ESTADO[turno.estado]}</span>
      {onCancelar && (
        <div className="turno__acciones">
          <Link to={`/turnos/${turno.id}/reprogramar`} className="boton-enlace boton-enlace--secundario boton-enlace--chico">
            Reprogramar
          </Link>
          <button type="button" className="boton-peligro boton-chico" onClick={() => onCancelar(turno)} disabled={cancelando}>
            {cancelando ? 'Cancelando…' : 'Cancelar'}
          </button>
        </div>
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
      <header className="encabezado-pagina">
        <div>
          <h1>Mis turnos</h1>
          <p>Podés reprogramar o cancelar tus turnos próximos.</p>
        </div>
        <Link to="/turnos/nuevo" className="boton-enlace">
          <CalendarPlus size={18} aria-hidden="true" /> Sacar turno
        </Link>
      </header>

      {error && <p className="mensaje-error" role="alert">{error}</p>}

      <div className="tarjeta mis-turnos__bloque">
        <h2>Próximos</h2>
        {proximos.length === 0 ? (
          <div className="vacio">
            <CalendarX size={32} aria-hidden="true" />
            <p>No tenés turnos próximos.</p>
            <Link to="/turnos/nuevo" className="boton-enlace boton-enlace--secundario">Sacar un turno</Link>
          </div>
        ) : (
          <ul className="mis-turnos__lista">
            {proximos.map((t) => (
              <TarjetaTurno key={t.id} turno={t} onCancelar={cancelar} cancelando={cancelandoId === t.id} />
            ))}
          </ul>
        )}
      </div>

      <div className="tarjeta mis-turnos__bloque">
        <h2>Historial</h2>
        {historial.length === 0 ? (
          <p className="mis-turnos__vacio">Todavía no hay turnos en tu historial.</p>
        ) : (
          <ul className="mis-turnos__lista mis-turnos__lista--historial">
            {historial.map((t) => (
              <TarjetaTurno key={t.id} turno={t} />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export default MisTurnos;