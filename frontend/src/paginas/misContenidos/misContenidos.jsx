import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { listarMisContenidos, cambiarEstadoContenido } from '../../servicios/biblioteca.js';
import { formatearFechaHora } from '../../utilidades/fechas.js';
import './misContenidos.css';

const NOMBRES_ESTADO = { borrador: 'Borrador', publicado: 'Publicado', archivado: 'Archivado' };

function MisContenidos() {
  const ubicacion = useLocation();
  const [contenidos, setContenidos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState(ubicacion.state?.mensaje ?? ''); // viene del editor
  const [ocupadoId, setOcupadoId] = useState(null);

  useEffect(() => {
    listarMisContenidos()
      .then(setContenidos)
      .catch((err) => setError(err.message))
      .finally(() => setCargando(false));
  }, []);

  async function cambiarEstado(contenido, estado) {
    if (estado === 'archivado' && !window.confirm(`¿Archivar "${contenido.titulo}"? Dejará de verse, pero no se borra.`)) {
      return;
    }
    setOcupadoId(contenido.id);
    setError('');
    try {
      const actualizado = await cambiarEstadoContenido(contenido.id, estado);
      setContenidos((lista) => lista.map((c) => (c.id === actualizado.id ? actualizado : c)));
      setMensaje(`"${actualizado.titulo}" ahora está ${NOMBRES_ESTADO[estado].toLowerCase()}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setOcupadoId(null);
    }
  }

  if (cargando) return <p>Cargando…</p>;

  return (
    <section className="mis-contenidos">
      <div className="mis-contenidos__encabezado">
        <h1>Contenidos</h1>
        <Link to="/contenidos/nuevo" className="mis-contenidos__nuevo">+ Nuevo contenido</Link>
      </div>

      {mensaje && <p className="mensaje-ok" role="status">{mensaje}</p>}
      {error && <p className="mensaje-error" role="alert">{error}</p>}

      {contenidos.length === 0 ? (
        <p>Todavía no creaste contenidos.</p>
      ) : (
        <ul className="mis-contenidos__lista">
          {contenidos.map((c) => {
            const ocupado = ocupadoId === c.id;
            return (
              <li key={c.id} className="tarjeta mis-contenidos__item">
                <div className="mis-contenidos__datos">
                  <span className={`estado estado--${c.estado}`}>{NOMBRES_ESTADO[c.estado]}</span>
                  <strong>{c.titulo}</strong>
                  <span className="mis-contenidos__detalle">
                    {c.tipo === 'video' ? 'Video' : 'Artículo'} · {c.visibilidad === 'publica' ? 'Público' : 'Solo pacientes'} ·{' '}
                    {c.autor} · editado {formatearFechaHora(c.actualizadoEn)} h
                  </span>
                </div>

                <div className="mis-contenidos__acciones">
                  <Link to={`/biblioteca/${c.id}`}>Ver</Link>
                  <Link to={`/contenidos/${c.id}/editar`}>Editar</Link>
                  {c.estado !== 'publicado' && c.estado !== 'archivado' && (
                    <button type="button" onClick={() => cambiarEstado(c, 'publicado')} disabled={ocupado}>Publicar</button>
                  )}
                  {c.estado === 'publicado' && (
                    <button type="button" className="boton-secundario" onClick={() => cambiarEstado(c, 'borrador')} disabled={ocupado}>
                      Pasar a borrador
                    </button>
                  )}
                  {c.estado !== 'archivado' ? (
                    <button type="button" className="boton-peligro" onClick={() => cambiarEstado(c, 'archivado')} disabled={ocupado}>
                      Archivar
                    </button>
                  ) : (
                    <button type="button" className="boton-secundario" onClick={() => cambiarEstado(c, 'borrador')} disabled={ocupado}>
                      Restaurar como borrador
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default MisContenidos;