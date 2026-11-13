import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { obtenerContenido, crearContenido, editarContenido } from '../../servicios/biblioteca.js';
import './editorContenido.css';

const VACIO = { titulo: '', resumen: '', cuerpo: '', tipo: 'articulo', videoUrl: '', visibilidad: 'pacientes' };

function EditorContenido() {
  const { id } = useParams(); // si hay id, estamos editando
  const navegar = useNavigate();
  const [valores, setValores] = useState(VACIO);
  const [cargando, setCargando] = useState(Boolean(id));
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!id) return;
    obtenerContenido(id)
      .then((c) =>
        setValores({
          titulo: c.titulo,
          resumen: c.resumen,
          cuerpo: c.cuerpo,
          tipo: c.tipo,
          videoUrl: c.videoUrl ?? '',
          visibilidad: c.visibilidad,
        })
      )
      .catch((err) => setErrorGeneral(err.message))
      .finally(() => setCargando(false));
  }, [id]);

  function manejarCambio(evento) {
    setValores({ ...valores, [evento.target.name]: evento.target.value });
  }

  async function manejarEnvio(evento) {
    evento.preventDefault();
    setErrores({});
    setErrorGeneral('');
    setGuardando(true);

    const datos = { ...valores, videoUrl: valores.videoUrl.trim() || null };
    try {
      if (id) {
        await editarContenido(id, datos);
        navegar('/contenidos', { state: { mensaje: 'Cambios guardados.' } });
      } else {
        await crearContenido(datos);
        navegar('/contenidos', { state: { mensaje: 'Contenido guardado como borrador. Publicalo cuando esté listo.' } });
      }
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

  if (cargando) return <p>Cargando…</p>;

  return (
    <section className="editor">
      <Link to="/contenidos">← Contenidos</Link>
      <h1>{id ? 'Editar contenido' : 'Nuevo contenido'}</h1>

      {errorGeneral && <p className="mensaje-error" role="alert">{errorGeneral}</p>}

      <form className="editor__formulario" onSubmit={manejarEnvio} noValidate>
        <label>
          Título
          <input name="titulo" value={valores.titulo} onChange={manejarCambio} aria-invalid={Boolean(errores.titulo)} />
          {errores.titulo && <span className="editor__error">{errores.titulo}</span>}
        </label>

        <label>
          Resumen (se muestra en la tarjeta de la biblioteca)
          <textarea name="resumen" rows={2} value={valores.resumen} onChange={manejarCambio} aria-invalid={Boolean(errores.resumen)} />
          {errores.resumen && <span className="editor__error">{errores.resumen}</span>}
        </label>

        <fieldset className="editor__opciones">
          <legend>Tipo</legend>
          <label>
            <input type="radio" name="tipo" value="articulo" checked={valores.tipo === 'articulo'} onChange={manejarCambio} />
            Artículo
          </label>
          <label>
            <input type="radio" name="tipo" value="video" checked={valores.tipo === 'video'} onChange={manejarCambio} />
            Video
          </label>
        </fieldset>

        <label>
          Enlace del video {valores.tipo === 'video' ? '(obligatorio)' : '(opcional)'}
          <input name="videoUrl" placeholder="https://…" value={valores.videoUrl} onChange={manejarCambio} aria-invalid={Boolean(errores.videoUrl)} />
          {errores.videoUrl && <span className="editor__error">{errores.videoUrl}</span>}
        </label>

        <label>
          Texto
          <textarea name="cuerpo" rows={10} value={valores.cuerpo} onChange={manejarCambio} aria-invalid={Boolean(errores.cuerpo)} />
          {errores.cuerpo && <span className="editor__error">{errores.cuerpo}</span>}
        </label>

        <fieldset className="editor__opciones">
          <legend>¿Quién puede verlo cuando esté publicado?</legend>
          <label>
            <input type="radio" name="visibilidad" value="publica" checked={valores.visibilidad === 'publica'} onChange={manejarCambio} />
            Cualquier persona (público)
          </label>
          <label>
            <input type="radio" name="visibilidad" value="pacientes" checked={valores.visibilidad === 'pacientes'} onChange={manejarCambio} />
            Solo pacientes con cuenta
          </label>
        </fieldset>

        <p className="editor__nota">
          {id ? 'Los cambios se aplican sobre el estado actual del contenido.' : 'Se guarda como borrador: nadie más lo ve hasta que lo publiques.'}
        </p>

        <button type="submit" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
      </form>
    </section>
  );
}

export default EditorContenido;