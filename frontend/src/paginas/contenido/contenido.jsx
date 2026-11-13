import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { obtenerContenido } from '../../servicios/biblioteca.js';
import { formatearFecha } from '../../utilidades/fechas.js';
import './contenido.css';

const NOMBRES_ESTADO = { borrador: 'borrador', publicado: 'publicado', archivado: 'archivado' };

function Contenido() {
  const { id } = useParams();
  const ubicacion = useLocation();
  const [contenido, setContenido] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null); // guardamos el error completo (con su código)

  useEffect(() => {
    obtenerContenido(id)
      .then(setContenido)
      .catch((err) => setError(err))
      .finally(() => setCargando(false));
  }, [id]);

  if (cargando) return <p>Cargando…</p>;

  if (error) {
    return (
      <section className="contenido">
        <Link to="/biblioteca">← Biblioteca</Link>
        <h1>{error.estado === 401 ? 'Contenido para pacientes' : 'Contenido no disponible'}</h1>
        <p>{error.message}</p>
        {error.estado === 401 && (
          <Link to="/ingresar" state={{ desde: ubicacion.pathname }} className="contenido__ingresar">
            Iniciar sesión
          </Link>
        )}
      </section>
    );
  }

  return (
    <article className="contenido">
      <Link to="/biblioteca">← Biblioteca</Link>

      {contenido.estado !== 'publicado' && (
        <p className="contenido__vista-previa">
          Vista previa: este contenido está en estado <strong>{NOMBRES_ESTADO[contenido.estado]}</strong>. Los pacientes
          no lo ven.
        </p>
      )}

      <h1>{contenido.titulo}</h1>
      <p className="contenido__datos">
        {contenido.autor}
        {contenido.publicadoEn && ` · ${formatearFecha(contenido.publicadoEn)}`}
        {contenido.visibilidad === 'pacientes' && ' · Solo pacientes'}
      </p>
      <p className="contenido__resumen">{contenido.resumen}</p>

      {contenido.videoUrl && (
        <p>
          <a href={contenido.videoUrl} target="_blank" rel="noopener noreferrer" className="contenido__video">
            ▶ Ver video ↗
          </a>
        </p>
      )}

      {/* Texto plano: React lo muestra como TEXTO, nunca como HTML (evita inyección de código) */}
      <div className="contenido__cuerpo">{contenido.cuerpo}</div>
    </article>
  );
}

export default Contenido;