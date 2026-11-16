import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import {
  obtenerEstructuraCurso,
  editarDatosCurso,
  cambiarEstadoCurso,
    asignarResponsables,
  agregarModulo,
  renombrarModulo,
  moverModulo,
  eliminarModulo,
  agregarClase,
  moverClase,
  eliminarClase,
} from '../../servicios/editorCursos.js';
import './editorCurso.css';
import { listarTodosLosProfesionales } from '../../servicios/admin.js';
import { useSesion } from '../../contexto/sesion/sesionContexto.js';
import { tieneRol } from '../../utilidades/roles.js';
import ListaCasillas from '../../componentes/listaCasillas/listaCasillas.jsx';




const NOMBRES_ESTADO = { borrador: 'Borrador', publicado: 'Publicado', archivado: 'Archivado' };

const TEXTO_ESTADO = {
  borrador: 'Solo lo ven los responsables. Publicalo cuando tenga al menos una clase.',
  publicado: 'Visible en el catálogo. Los pacientes con inscripción activa pueden cursarlo.',
  archivado: 'No se muestra en el catálogo y los inscriptos ya no pueden entrar.',
};

/* ------------------------------------------------------------------
   Menú "⋯": agrupa las acciones secundarias para no llenar la fila de botones.
   Se cierra al elegir una opción, al tocar afuera o con la tecla Escape.
------------------------------------------------------------------- */
function MenuAcciones({ etiqueta, opciones }) {
  const [abierto, setAbierto] = useState(false);
  const contenedor = useRef(null);

  useEffect(() => {
    if (!abierto) return;
    function cerrarSiEsAfuera(e) {
      if (!contenedor.current?.contains(e.target)) setAbierto(false);
    }
    function cerrarConEscape(e) {
      if (e.key === 'Escape') setAbierto(false);
    }
    document.addEventListener('pointerdown', cerrarSiEsAfuera);
    document.addEventListener('keydown', cerrarConEscape);
    return () => {
      document.removeEventListener('pointerdown', cerrarSiEsAfuera);
      document.removeEventListener('keydown', cerrarConEscape);
    };
  }, [abierto]);

  return (
    <div className="menu-acciones" ref={contenedor}>
      <button
        type="button"
        className="menu-acciones__boton"
        aria-label={etiqueta}
        aria-haspopup="menu"
        aria-expanded={abierto}
        onClick={() => setAbierto(!abierto)}
      >
        ⋯
      </button>
      {abierto && (
        <ul className="menu-acciones__lista" role="menu">
          {opciones.map((opcion) => (
            <li key={opcion.texto} role="none">
              <button
                type="button"
                role="menuitem"
                className={opcion.peligro ? 'menu-acciones__opcion menu-acciones__opcion--peligro' : 'menu-acciones__opcion'}
                disabled={opcion.deshabilitada}
                onClick={() => {
                  setAbierto(false);
                  opcion.accion();
                }}
              >
                {opcion.texto}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------
   Campo de una línea para agregar o renombrar.
   El botón queda desactivado mientras el título esté vacío (antes se podía
   enviar vacío y el error aparecía arriba de todo, fuera de la vista).
------------------------------------------------------------------- */
function FormularioTitulo({ valorInicial = '', textoBoton, placeholder, onEnviar, onCancelar }) {
  const [titulo, setTitulo] = useState(valorInicial);
  const [enviando, setEnviando] = useState(false);
  const vacio = titulo.trim() === '';

  async function manejarEnvio(e) {
    e.preventDefault();
    if (vacio || enviando) return;
    setEnviando(true);
    const ok = await onEnviar(titulo.trim());
    setEnviando(false);
    if (ok && !valorInicial) setTitulo('');
  }

  return (
    <form
      className="formulario-titulo"
      onSubmit={manejarEnvio}
      onKeyDown={(e) => e.key === 'Escape' && onCancelar?.()}
    >
      <input
        value={titulo}
        onChange={(e) => setTitulo(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        autoFocus
        maxLength={150}
      />
      <button type="submit" disabled={vacio || enviando}>
        {enviando ? 'Guardando…' : textoBoton}
      </button>
      {onCancelar && (
        <button type="button" className="boton-texto" onClick={onCancelar}>
          Cancelar
        </button>
      )}
    </form>
  );
}

/* Botón discreto "+ Agregar…" que se convierte en el formulario al tocarlo */
function AgregarEnLinea({ texto, placeholder, onEnviar, className = '' }) {
  const [abierto, setAbierto] = useState(false);

  if (!abierto) {
    return (
      <button type="button" className={`boton-agregar ${className}`} onClick={() => setAbierto(true)}>
        + {texto}
      </button>
    );
  }

  return (
    <FormularioTitulo
      textoBoton="Agregar"
      placeholder={placeholder}
      onEnviar={onEnviar}
      onCancelar={() => setAbierto(false)}
    />
  );
}


/* Solo para admin: elegir los profesionales a cargo del curso */
function SeccionResponsables({ curso, onGuardar }) {
  const [profesionales, setProfesionales] = useState([]);
  const [elegidos, setElegidos] = useState(curso.responsables.map((r) => r.id));
  const [error, setError] = useState('');

  useEffect(() => {
    listarTodosLosProfesionales()
      .then(setProfesionales)
      .catch((err) => setError(err.message));
  }, []);

  const actuales = curso.responsables.map((r) => r.id).sort().join();
  const sinCambios = [...elegidos].sort().join() === actuales;

  return (
    <details className="tarjeta editor-curso__plegable">
      <summary>Responsables: {curso.profesionales.join(', ') || 'ninguno'}</summary>
      <div className="editor-curso__responsables">
        {error && <p className="mensaje-error">{error}</p>}
        <ListaCasillas
          leyenda="Profesionales a cargo del curso"
          opciones={profesionales.map((p) => ({ valor: p.id, texto: `${p.nombre} (${p.matricula})` }))}
          seleccionados={elegidos}
          onCambiar={setElegidos}
          error={elegidos.length === 0 ? 'Elegí al menos un profesional.' : ''}
        />
        <button type="button" disabled={elegidos.length === 0 || sinCambios} onClick={() => onGuardar(elegidos)}>
          Guardar responsables
        </button>
      </div>
    </details>
  );
}









function FormularioDatosCurso({ curso, onGuardar }) {
  const [valores, setValores] = useState({
    titulo: curso.titulo,
    descripcion: curso.descripcion,
    precio: String(curso.precio),
  });

  function manejarCambio(e) {
    setValores({ ...valores, [e.target.name]: e.target.value });
  }

  function manejarEnvio(e) {
    e.preventDefault();
    onGuardar({ ...valores, precio: Number(valores.precio) });
  }

  return (
    <form className="editor-curso__datos" onSubmit={manejarEnvio} noValidate>
      <label>
        Título
        <input name="titulo" value={valores.titulo} onChange={manejarCambio} />
      </label>
      <label>
        Descripción
        <textarea name="descripcion" rows={3} value={valores.descripcion} onChange={manejarCambio} />
      </label>
      <label className="editor-curso__precio">
        Precio en pesos
        <input name="precio" type="number" min="0" step="1" value={valores.precio} onChange={manejarCambio} />
      </label>
      <button type="submit">Guardar datos</button>
    </form>
  );
}

/* ------------------------------------------------------------------
   Página principal del editor
------------------------------------------------------------------- */
function EditorCurso() {
  const { cursoId } = useParams();
    const { usuario } = useSesion();
  const [curso, setCurso] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState('');
  const [aviso, setAviso] = useState(null); // { tipo: 'ok' | 'error', texto }
  const [renombrandoId, setRenombrandoId] = useState(null);

  useEffect(() => {
    obtenerEstructuraCurso(cursoId)
      .then(setCurso)
      .catch((err) => setErrorCarga(err.message))
      .finally(() => setCargando(false));
  }, [cursoId]);

  // Los avisos de éxito se van solos a los 4 segundos; los de error quedan hasta cerrarlos
  useEffect(() => {
    if (aviso?.tipo !== 'ok') return;
    const temporizador = setTimeout(() => setAviso(null), 4000);
    return () => clearTimeout(temporizador);
  }, [aviso]);

  // Todas las acciones pasan por acá: el servidor devuelve el curso completo y lo redibujamos
  async function ejecutar(accion, textoExito = '') {
    setAviso(null);
    try {
      setCurso(await accion());
      if (textoExito) setAviso({ tipo: 'ok', texto: textoExito });
      return true;
    } catch (err) {
      setAviso({ tipo: 'error', texto: err.detalles?.[0]?.mensaje || err.message });
      return false;
    }
  }


  const navigate = useNavigate();

  // Crea la clase y abre directamente su editor para cargar el contenido
  async function agregarClaseYEditar(modulo, titulo) {
    setAviso(null);
    try {
      const actualizado = await agregarClase(modulo.id, titulo);
      const idsAnteriores = new Set(modulo.clases.map((c) => c.id));
      const nueva = actualizado.modulos
        .find((m) => m.id === modulo.id)
        ?.clases.find((c) => !idsAnteriores.has(c.id));
      setCurso(actualizado);
      if (nueva) navigate(`/gestion-cursos/${actualizado.id}/clases/${nueva.id}`);
      return true;
    } catch (err) {
      setAviso({ tipo: 'error', texto: err.detalles?.[0]?.mensaje || err.message });
      return false;
    }
  }






  function confirmarYEjecutar(pregunta, accion, textoExito) {
    if (window.confirm(pregunta)) ejecutar(accion, textoExito);
  }

  if (cargando) return <p>Cargando…</p>;
  if (!curso) return <p className="mensaje-error">{errorCarga}</p>;

  const totalClases = curso.modulos.reduce((suma, m) => suma + m.clases.length, 0);

  return (
    <section className="editor-curso">
      <Link to="/gestion-cursos" className="editor-curso__volver">← Mis cursos</Link>

      {/* ----- Cabecera: título, estado y acciones de publicación ----- */}
      <header className="editor-curso__cabecera">
        <div className="editor-curso__titulo">
          <h1>{curso.titulo}</h1>
          <span className={`estado estado--${curso.estado}`}>{NOMBRES_ESTADO[curso.estado]}</span>
        </div>
        <p className="editor-curso__detalle">
          {curso.modulos.length} módulo(s) · {totalClases} clase(s) · {curso.inscriptos} inscripto(s) ·
          Responsables: {curso.profesionales.join(', ')}
        </p>

        <div className="editor-curso__publicacion">
          <p>{TEXTO_ESTADO[curso.estado]}</p>
          <div className="editor-curso__botones">
            {curso.estado !== 'publicado' && (
              <button type="button" onClick={() => ejecutar(() => cambiarEstadoCurso(curso.id, 'publicado'), 'Curso publicado.')}>
                Publicar
              </button>
            )}
            {curso.estado !== 'borrador' && (
              <button
                type="button"
                className="boton-secundario"
                onClick={() => ejecutar(() => cambiarEstadoCurso(curso.id, 'borrador'), 'El curso volvió a borrador.')}
              >
                Pasar a borrador
              </button>
            )}
            {curso.estado !== 'archivado' && (
              <button
                type="button"
                className="boton-texto boton-texto--peligro"
                onClick={() =>
                  confirmarYEjecutar(
                    `¿Archivar "${curso.titulo}"? Los ${curso.inscriptos} inscripto(s) dejarán de tener acceso.`,
                    () => cambiarEstadoCurso(curso.id, 'archivado'),
                    'Curso archivado.'
                  )
                }
              >
                Archivar
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ----- Datos del curso: plegados para que no ocupen lugar ----- */}
      <details className="tarjeta editor-curso__plegable">
        <summary>Título, descripción y precio</summary>
        <FormularioDatosCurso
          key={curso.id}
          curso={curso}
          onGuardar={(datos) => ejecutar(() => editarDatosCurso(curso.id, datos), 'Datos guardados.')}
        />
      </details>




      {tieneRol(usuario, 'admin') && (
        <SeccionResponsables
          curso={curso}
          onGuardar={(ids) => ejecutar(() => asignarResponsables(curso.id, ids), 'Responsables actualizados.')}
        />
      )}

      {/* ----- Estructura ----- */}
      <h2>Contenido del curso</h2>

      {curso.modulos.length === 0 && (
        <p className="editor-curso__vacio">Todavía no hay módulos. Empezá agregando el primero.</p>
      )}

      <ol className="editor-curso__modulos">
        {curso.modulos.map((modulo, indiceModulo) => (
          <li key={modulo.id} className="modulo-editor">
            <div className="modulo-editor__encabezado">
              {renombrandoId === modulo.id ? (
                <FormularioTitulo
                  valorInicial={modulo.titulo}
                  textoBoton="Guardar"
                  placeholder="Título del módulo"
                  onEnviar={async (titulo) => {
                    const ok = await ejecutar(() => renombrarModulo(modulo.id, titulo), 'Módulo renombrado.');
                    if (ok) setRenombrandoId(null);
                    return ok;
                  }}
                  onCancelar={() => setRenombrandoId(null)}
                />
              ) : (
                <>
                  <div>
                    <span className="modulo-editor__numero">Módulo {indiceModulo + 1}</span>
                    <h3>{modulo.titulo}</h3>
                  </div>
                  <MenuAcciones
                    etiqueta={`Acciones del módulo ${modulo.titulo}`}
                    opciones={[
                      { texto: 'Renombrar', accion: () => setRenombrandoId(modulo.id) },
                      { texto: 'Subir', deshabilitada: indiceModulo === 0, accion: () => ejecutar(() => moverModulo(modulo.id, 'arriba')) },
                      {
                        texto: 'Bajar',
                        deshabilitada: indiceModulo === curso.modulos.length - 1,
                        accion: () => ejecutar(() => moverModulo(modulo.id, 'abajo')),
                      },
                      {
                        texto: 'Eliminar módulo',
                        peligro: true,
                        accion: () =>
                          confirmarYEjecutar(`¿Eliminar el módulo "${modulo.titulo}"?`, () => eliminarModulo(modulo.id), 'Módulo eliminado.'),
                      },
                    ]}
                  />
                </>
              )}
            </div>

            {modulo.clases.length === 0 && <p className="editor-curso__vacio">Este módulo no tiene clases.</p>}

            <ol className="modulo-editor__clases">
              {modulo.clases.map((clase, indiceClase) => (
                <li key={clase.id} className="clase-editor">
                  <span className="clase-editor__numero" aria-hidden="true">{indiceClase + 1}</span>
                  <div className="clase-editor__texto">
                    <Link to={`/gestion-cursos/${curso.id}/clases/${clase.id}`} className="clase-editor__titulo">
                      {clase.titulo}
                    </Link>
                    <span className="clase-editor__etiquetas">
                      {!clase.contenido && <span className="etiqueta etiqueta--privada">Sin contenido</span>}
                      {clase.actividades.length > 0 && <span className="etiqueta">{clase.actividades.length} actividad(es)</span>}
                    </span>
                  </div>
                  <Link to={`/gestion-cursos/${curso.id}/clases/${clase.id}`} className="clase-editor__editar">
                    Editar
                  </Link>
                  <MenuAcciones
                    etiqueta={`Acciones de la clase ${clase.titulo}`}
                    opciones={[
                      { texto: 'Subir', deshabilitada: indiceClase === 0, accion: () => ejecutar(() => moverClase(clase.id, 'arriba')) },
                      {
                        texto: 'Bajar',
                        deshabilitada: indiceClase === modulo.clases.length - 1,
                        accion: () => ejecutar(() => moverClase(clase.id, 'abajo')),
                      },
                      {
                        texto: 'Eliminar clase',
                        peligro: true,
                        accion: () =>
                          confirmarYEjecutar(`¿Eliminar la clase "${clase.titulo}"?`, () => eliminarClase(clase.id), 'Clase eliminada.'),
                      },
                    ]}
                  />
                </li>
              ))}
            </ol>

            <AgregarEnLinea
              texto="Agregar clase"
              placeholder="Título de la nueva clase"
                           onEnviar={(titulo) => agregarClaseYEditar(modulo, titulo)}
            />
          </li>
        ))}
      </ol>

      <AgregarEnLinea
        texto="Agregar módulo"
        placeholder="Título del nuevo módulo"
        className="boton-agregar--modulo"
        onEnviar={(titulo) => ejecutar(() => agregarModulo(curso.id, titulo), 'Módulo agregado.')}
      />

      {/* ----- Aviso flotante: siempre visible, aunque estés abajo de todo ----- */}
      <div className="aviso-flotante" aria-live="polite">
        {aviso && (
          <div className={`aviso-flotante__caja aviso-flotante__caja--${aviso.tipo}`} role={aviso.tipo === 'error' ? 'alert' : 'status'}>
            <span>{aviso.texto}</span>
            <button type="button" aria-label="Cerrar aviso" onClick={() => setAviso(null)}>✕</button>
          </div>
        )}
      </div>
    </section>
  );
}

export default EditorCurso;