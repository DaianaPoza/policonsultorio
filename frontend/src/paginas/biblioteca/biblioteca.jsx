import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { BookOpen, FileText, Play, Search } from 'lucide-react';
import { listarBiblioteca } from '../../servicios/biblioteca.js';
import { useSesion } from '../../contexto/sesion/sesionContexto.js';
import { formatearFecha } from '../../utilidades/fechas.js';
import './biblioteca.css';

function Biblioteca() {
  const { usuario } = useSesion();
  const [texto, setTexto] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [contenidos, setContenidos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  // Se vuelve a pedir cuando cambia la búsqueda o la sesión (al ingresar se ven más contenidos)
  useEffect(() => {
    let vigente = true;
    listarBiblioteca(busqueda)
      .then((datos) => vigente && setContenidos(datos))
      .catch((err) => vigente && setError(err.message))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [busqueda, usuario]);

  function buscar(evento) {
    evento.preventDefault();
    setCargando(true);
    setError('');
    setBusqueda(texto.trim());
  }

  return (
    <section className="biblioteca">
      <header className="encabezado-pagina">
        <div>
          <h1>Biblioteca educativa</h1>
          <p>Artículos y videos preparados por nuestros profesionales.</p>
        </div>
      </header>

      {!usuario && (
        <p className="aviso biblioteca__aviso">
          Estás viendo el contenido público. <Link to="/ingresar" state={{ desde: '/biblioteca' }}>Ingresá</Link> para ver
          también el material exclusivo para pacientes.
        </p>
      )}

      <form className="biblioteca__busqueda" onSubmit={buscar} role="search">
        <Search size={18} className="biblioteca__lupa" aria-hidden="true" />
        <input
          type="search"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Buscar por título o tema"
          aria-label="Buscar en la biblioteca"
        />
        <button type="submit">Buscar</button>
      </form>

      {error && <p className="mensaje-error">{error}</p>}

      {cargando ? (
        <p className="biblioteca__cargando">Cargando…</p>
      ) : contenidos.length === 0 ? (
        <div className="tarjeta vacio">
          <BookOpen size={32} aria-hidden="true" />
          <p>No se encontraron contenidos{busqueda && ` para "${busqueda}"`}.</p>
        </div>
      ) : (
        <ul className="biblioteca__grilla">
          {contenidos.map((c) => (
            <li key={c.id}>
              <Link to={`/biblioteca/${c.id}`} className="tarjeta biblioteca__tarjeta">
                <div className="biblioteca__etiquetas">
                  <span className="biblioteca__tipo" aria-hidden="true">
                    {c.tipo === 'video' ? <Play size={16} /> : <FileText size={16} />}
                  </span>
                  <span className="etiqueta">{c.tipo === 'video' ? 'Video' : 'Artículo'}</span>
                  {c.visibilidad === 'pacientes' && <span className="etiqueta etiqueta--privada">Solo pacientes</span>}
                </div>
                <h2 className="biblioteca__titulo">{c.titulo}</h2>
                <p className="biblioteca__resumen">{c.resumen}</p>
                <p className="biblioteca__autor">
                  {c.autor} · {formatearFecha(c.publicadoEn)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default Biblioteca;