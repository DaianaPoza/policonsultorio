import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { Lock, Play } from 'lucide-react';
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
        <Link to="/biblioteca" className="contenido__volver">← Biblioteca</Link>
        <div className="tarjeta vacio">
          <Lock size={32} aria-hidden="true" />
          <h1 className="contenido__sin-acceso">{error.estado === 401 ? 'Contenido para pacientes' : 'Contenido no disponible'}</h1>
          <p>{error.message}</p>
          {error.estado === 401 && (
            <Link to="/ingresar" state={{ desde: ubicacion.pathname }} className="boton-enlace">
              Iniciar sesión
            </Link>
          )}
        </div>
      </section>
    );
  }

  return (
    <article className="contenido">
      <Link to="/biblioteca" className="contenido__volver">← Biblioteca</Link>

      {contenido.estado !== 'publicado' && (
        <p className="aviso">
          Vista previa: este contenido está en estado <strong>{NOMBRES_ESTADO[contenido.estado]}</strong>. Los pacientes no lo ven.
        </p>
      )}

      <header className="contenido__encabezado">
        <div className="contenido__etiquetas">
          <span className="etiqueta">{contenido.tipo === 'video' ? 'Video' : 'Artículo'}</span>
          {contenido.visibilidad === 'pacientes' && <span className="etiqueta etiqueta--privada">Solo pacientes</span>}
        </div>
        <h1>{contenido.titulo}</h1>
        <p className="contenido__datos">
          {contenido.autor}
          {contenido.publicadoEn && ` · ${formatearFecha(contenido.publicadoEn)}`}
        </p>
      </header>

      <p className="contenido__resumen">{contenido.resumen}</p>

      {contenido.videoUrl && (
        <a href={contenido.videoUrl} target="_blank" rel="noopener noreferrer" className="boton-enlace contenido__video">
          <Play size={16} aria-hidden="true" /> Ver video
        </a>
      )}

      {/* Texto plano: React lo muestra como TEXTO, nunca como HTML (evita inyección de código) */}
      <div className="contenido__cuerpo">{contenido.cuerpo}</div>
    </article>
  );
}

export default Contenido;