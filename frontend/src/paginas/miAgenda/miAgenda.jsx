import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Check, ChevronLeft, ChevronRight, FileText, UserX, CalendarX } from 'lucide-react';
import { obtenerMiAgenda, cambiarEstadoTurno } from '../../servicios/agendaProfesional.js';
import { fechaHoyArgentina, sumarDias, formatearFechaLarga, formatearHora, calcularEdad } from '../../utilidades/fechas.js';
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
      setTurnos((actuales) => actuales.map((t) => (t.id === resultado.id ? { ...t, estado: resultado.estado } : t)));
    } catch (err) {
      setError(err.message);
    } finally {
      setActualizandoId(null);
    }
  }

  const ahora = new Date();
  const activos = turnos.filter((t) => t.estado !== 'cancelado');
  const contar = (estado) => activos.filter((t) => t.estado === estado).length;

  return (
    <section className="mi-agenda">
      <header className="encabezado-pagina">
        <div>
          <h1>Mi agenda</h1>
          <p className="mi-agenda__fecha">{formatearFechaLarga(fecha)}</p>
        </div>
        <div className="mi-agenda__navegacion" role="group" aria-label="Cambiar de día">
          <button type="button" className="boton-secundario" aria-label="Día anterior" onClick={() => irA(sumarDias(fecha, -1))}>
            <ChevronLeft size={18} />
          </button>
          <button type="button" className="boton-secundario" onClick={() => irA(hoy)} disabled={fecha === hoy}>
            Hoy
          </button>
          <button type="button" className="boton-secundario" aria-label="Día siguiente" onClick={() => irA(sumarDias(fecha, 1))}>
            <ChevronRight size={18} />
          </button>
        </div>
      </header>

      {/* Resumen del día en números */}
      <div className="mi-agenda__resumen">
        <div><strong>{activos.length}</strong><span>turnos</span></div>
        <div><strong>{contar('reservado')}</strong><span>por atender</span></div>
        <div><strong>{contar('atendido')}</strong><span>atendidos</span></div>
        <div><strong>{contar('ausente')}</strong><span>ausentes</span></div>
      </div>

      {error && <p className="mensaje-error" role="alert">{error}</p>}

      <div className="tarjeta mi-agenda__lista-tarjeta">
        {cargando ? (
          <p className="mi-agenda__cargando">Cargando turnos…</p>
        ) : turnos.length === 0 ? (
          <div className="vacio">
            <CalendarX size={32} aria-hidden="true" />
            <p>No tenés turnos este día.</p>
          </div>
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
                    <span>
                      DNI {t.paciente.dni} · {calcularEdad(t.paciente.fechaNacimiento)} años · {t.especialidad}
                    </span>
                  </div>
                  <span className={`estado estado--${t.estado}`}>{NOMBRES_ESTADO[t.estado]}</span>

                  <div className="turno-agenda__acciones">
                    {t.estado !== 'cancelado' && (
                      <Link
                        className="boton-enlace boton-enlace--secundario boton-enlace--chico"
                        to={`/historias/${t.paciente.id}?turno=${t.id}`}
                      >
                        <FileText size={16} aria-hidden="true" /> Historia
                      </Link>
                    )}
                    {puedeMarcar && (
                      <>
                        <button
                          type="button"
                          className="boton-chico"
                          onClick={() => marcar(t, 'atendido')}
                          disabled={ocupado || t.estado === 'atendido'}
                        >
                          <Check size={16} aria-hidden="true" /> Atendido
                        </button>
                        <button
                          type="button"
                          className="boton-secundario boton-chico"
                          onClick={() => marcar(t, 'ausente')}
                          disabled={ocupado || t.estado === 'ausente'}
                        >
                          <UserX size={16} aria-hidden="true" /> Ausente
                        </button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

export default MiAgenda;