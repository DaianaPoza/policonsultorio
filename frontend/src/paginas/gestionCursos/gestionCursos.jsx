import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { listarCursosEditables, crearCurso } from '../../servicios/editorCursos.js';
import { listarTodosLosProfesionales } from '../../servicios/admin.js';
import { useSesion } from '../../contexto/sesion/sesionContexto.js';
import { tieneRol } from '../../utilidades/roles.js';
import { formatearPesos } from '../../utilidades/dinero.js';
import ListaCasillas from '../../componentes/listaCasillas/listaCasillas.jsx';
import './gestionCursos.css';

const NOMBRES_ESTADO = { borrador: 'Borrador', publicado: 'Publicado', archivado: 'Archivado' };

// elegirResponsables = true cuando crea admin (sin ficha de profesional): debe indicar quién estará a cargo
function FormularioNuevoCurso({ elegirResponsables, onCreado, onCancelar }) {
  const [valores, setValores] = useState({ titulo: '', descripcion: '', precio: '' });
  const [profesionales, setProfesionales] = useState([]);
  const [responsables, setResponsables] = useState([]);
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!elegirResponsables) return;
    listarTodosLosProfesionales()
      .then(setProfesionales)
      .catch((err) => setErrorGeneral(err.message));
  }, [elegirResponsables]);

  function manejarCambio(e) {
    setValores({ ...valores, [e.target.name]: e.target.value });
  }

  async function manejarEnvio(e) {
    e.preventDefault();
    setErrores({});
    setErrorGeneral('');
    setGuardando(true);
    try {
      const datos = { ...valores, precio: Number(valores.precio), ...(elegirResponsables && { profesionalIds: responsables }) };
      const curso = await crearCurso(datos);
      onCreado(curso);
    } catch (err) {
      if (err.estado === 400 && err.detalles) {
        const porCampo = {};
        for (const d of err.detalles) porCampo[d.campo] = d.mensaje;
        setErrores(porCampo);
      } else {
        setErrorGeneral(err.message);
      }
      setGuardando(false);
    }
  }

  return (
    <form className="tarjeta gestion-cursos__nuevo" onSubmit={manejarEnvio} noValidate>
      <h2>Nuevo curso</h2>
      {errorGeneral && <p className="mensaje-error">{errorGeneral}</p>}
      <label>
        Título
        <input name="titulo" value={valores.titulo} onChange={manejarCambio} aria-invalid={Boolean(errores.titulo)} />
        {errores.titulo && <span className="campo-error">{errores.titulo}</span>}
      </label>
      <label>
        Descripción
        <textarea name="descripcion" rows={3} value={valores.descripcion} onChange={manejarCambio} aria-invalid={Boolean(errores.descripcion)} />
        {errores.descripcion && <span className="campo-error">{errores.descripcion}</span>}
      </label>
      <label>
        Precio en pesos
        <input name="precio" type="number" min="0" step="1" value={valores.precio} onChange={manejarCambio} aria-invalid={Boolean(errores.precio)} />
        {errores.precio && <span className="campo-error">{errores.precio}</span>}
      </label>

      {elegirResponsables && (
        <ListaCasillas
          leyenda="Profesionales responsables"
          opciones={profesionales.map((p) => ({ valor: p.id, texto: `${p.nombre} (${p.matricula})` }))}
          seleccionados={responsables}
          onCambiar={setResponsables}
          error={errores.profesionalIds}
        />
      )}

      <div className="gestion-cursos__botones">
        <button type="submit" disabled={guardando || (elegirResponsables && responsables.length === 0)}>
          {guardando ? 'Creando…' : 'Crear curso (borrador)'}
        </button>
        <button type="button" className="boton-secundario" onClick={onCancelar}>Cancelar</button>
      </div>
    </form>
  );
}

function GestionCursos() {
  const { usuario } = useSesion();
  const navegar = useNavigate();
  const [cursos, setCursos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [creando, setCreando] = useState(false);

  useEffect(() => {
    listarCursosEditables()
      .then(setCursos)
      .catch((err) => setError(err.message))
      .finally(() => setCargando(false));
  }, []);

  if (cargando) return <p>Cargando…</p>;

  const esProfesional = tieneRol(usuario, 'profesional');
  const puedeCrear = esProfesional || tieneRol(usuario, 'admin');

  return (
    <section className="gestion-cursos">
      <div className="gestion-cursos__encabezado">
        <h1>Editar cursos</h1>
        {puedeCrear && !creando && (
          <button type="button" onClick={() => setCreando(true)}>+ Nuevo curso</button>
        )}
      </div>

      {error && <p className="mensaje-error">{error}</p>}

      {creando && (
        <FormularioNuevoCurso
          elegirResponsables={!esProfesional}
          onCreado={(curso) => navegar(`/gestion-cursos/${curso.id}`)}
          onCancelar={() => setCreando(false)}
        />
      )}

      {cursos.length === 0 ? (
        <p>No tenés cursos para editar.</p>
      ) : (
        <ul className="gestion-cursos__lista">
          {cursos.map((c) => (
            <li key={c.id} className="tarjeta gestion-cursos__item">
              <div>
                <span className={`estado estado--${c.estado}`}>{NOMBRES_ESTADO[c.estado]}</span>
                <h2 className="gestion-cursos__titulo">{c.titulo}</h2>
                <p className="gestion-cursos__detalle">
                  {formatearPesos(c.precio)} · {c.modulos} módulo(s) · {c.inscriptos} inscripto(s)
                </p>
              </div>
              <Link to={`/gestion-cursos/${c.id}`} className="gestion-cursos__editar">Editar →</Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default GestionCursos;