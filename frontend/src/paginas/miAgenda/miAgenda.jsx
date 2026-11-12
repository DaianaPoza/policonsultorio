import { Link } from 'react-router';

import { useEffect, useState } from 'react';
import { obtenerMiAgenda, cambiarEstadoTurno } from '../../servicios/agendaProfesional.js';
import {
  fechaHoyArgentina,
  sumarDias,
  formatearFechaLarga,
  formatearHora,
  calcularEdad,
} from '../../utilidades/fechas.js';
import './miAgenda.css';

const NOMBRES_ESTADO = {
  reservado: 'Reservado',
  cancelado: 'Cancelado',
  atendido: 'Atendido',
  ausente: 'Ausente',
};

function MiAgenda() {
  const hoy = fechaHoyArgentina();
  const [fecha, setFecha] = useState(hoy);
  const [turnos, setTurnos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [actualizandoId, setActualizandoId] = useState(null);

  // Cada vez que cambia la fecha, pedimos los turnos de ese día
  useEffect(() => {
    let vigente = true; // evita mostrar una respuesta vieja si se cambia de día muy rápido
    obtenerMiAgenda(fecha, fecha)
      .then((datos) => vigente && setTurnos(datos))
      .catch((err) => vigente && setError(err.message))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [fecha]);

  function irA(nuevaFecha) {
    setCargando(true);
    setError('');
    setFecha(nuevaFecha);
  }

  async function marcar(turno, estado) {
    setActualizandoId(turno.id);
    setError('');
    try {
      const resultado = await cambiarEstadoTurno(turno.id, estado);
      setTurnos((actuales) =>
        actuales.map((t) => (t.id === resultado.id ? { ...t, estado: resultado.estado } : t))
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setActualizandoId(null);
    }
  }

  const ahora = new Date();

  return (
    <section className="mi-agenda">
      <h2>Mi agenda</h2>

      <div className="mi-agenda__navegacion">
        <button type="button" onClick={() => irA(sumarDias(fecha, -1))}>← Anterior</button>
        <button type="button" onClick={() => irA(hoy)} disabled={fecha === hoy}>Hoy</button>
        <button type="button" onClick={() => irA(sumarDias(fecha, 1))}>Siguiente →</button>
      </div>

      <h3 className="mi-agenda__fecha">{formatearFechaLarga(fecha)}</h3>

      {error && <p className="mi-agenda__error" role="alert">{error}</p>}

      {cargando ? (
        <p>Cargando turnos…</p>
      ) : turnos.length === 0 ? (
        <p>No tenés turnos este día.</p>
      ) : (
        <ul className="mi-agenda__lista">
          {turnos.map((t) => {
            const yaEmpezo = new Date(t.inicio) <= ahora;
            const puedeMarcar = yaEmpezo && t.estado !== 'cancelado';
            const ocupado = actualizandoId === t.id;
            return (
              <li key={t.id} className={`turno-agenda turno-agenda--${t.estado}`}>
                <span className="turno-agenda__hora">{formatearHora(t.inicio)}</span>
                <div className="turno-agenda__paciente">
                  <strong>{t.paciente.nombre}</strong>
                  <br />
                  DNI {t.paciente.dni} · {calcularEdad(t.paciente.fechaNacimiento)} años · {t.especialidad}
                </div>

                {t.estado !== 'cancelado' && (
                  <Link className="turno-agenda__historia" to={`/historias/${t.paciente.id}?turno=${t.id}`}>
                    Historia clínica
                  </Link>
                )}


                <span className={`turno-agenda__estado turno-agenda__estado--${t.estado}`}>
                  {NOMBRES_ESTADO[t.estado]}
                </span>
                {puedeMarcar && (
                  <div className="turno-agenda__acciones">
                    <button
                      type="button"
                      onClick={() => marcar(t, 'atendido')}
                      disabled={ocupado || t.estado === 'atendido'}
                    >
                      Atendido
                    </button>
                    <button
                      type="button"
                      className="turno-agenda__ausente"
                      onClick={() => marcar(t, 'ausente')}
                      disabled={ocupado || t.estado === 'ausente'}
                    >
                      Ausente
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default MiAgenda;