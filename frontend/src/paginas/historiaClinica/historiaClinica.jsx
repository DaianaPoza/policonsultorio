import { useEffect, useState } from 'react';
import { useParams, useSearchParams, Link } from 'react-router';
import {
  obtenerHistoria,
  crearRegistro,
  editarRegistro,
  firmarRegistro,
  crearEnmienda,
  agregarDato,
  desactivarDato,
} from '../../servicios/historias.js';
import { formatearFechaHora, calcularEdad } from '../../utilidades/fechas.js';
import FormularioRegistro from '../../componentes/formularioRegistro/formularioRegistro.jsx';
import './historiaClinica.css';

const TIPOS = { alergia: 'Alergia', medicacion: 'Medicación', antecedente: 'Antecedente' };
const ORIGENES = { paciente: 'Referido por el paciente', profesional: 'Registrado por profesional' };

// ---------- Formulario para agregar un dato relevante ----------
function FormularioDato({ onGuardar, onCancelar }) {
  const [valores, setValores] = useState({ tipo: 'alergia', descripcion: '', origen: 'paciente' });
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  function manejarCambio(evento) {
    setValores({ ...valores, [evento.target.name]: evento.target.value });
  }

  async function manejarEnvio(evento) {
    evento.preventDefault();
    setError('');
    setGuardando(true);
    try {
      await onGuardar(valores);
    } catch (err) {
      setError(err.detalles?.[0]?.mensaje || err.message);
      setGuardando(false);
    }
  }

  return (
    <form className="historia__formulario-dato" onSubmit={manejarEnvio} noValidate>
      <select name="tipo" value={valores.tipo} onChange={manejarCambio}>
        <option value="alergia">Alergia</option>
        <option value="medicacion">Medicación</option>
        <option value="antecedente">Antecedente</option>
      </select>
      <input name="descripcion" placeholder="Descripción" value={valores.descripcion} onChange={manejarCambio} />
      <select name="origen" value={valores.origen} onChange={manejarCambio}>
        <option value="paciente">Referido por el paciente</option>
        <option value="profesional">Registrado por profesional</option>
      </select>
      <button type="submit" disabled={guardando}>Agregar</button>
      <button type="button" className="historia__boton-secundario" onClick={onCancelar}>Cancelar</button>
      {error && <p className="historia__error">{error}</p>}
    </form>
  );
}

// ---------- Tarjeta de un registro clínico ----------
function TarjetaRegistro({ registro, original, esMio, onEditar, onFirmar, onEnmendar }) {
  const esBorrador = registro.estado === 'borrador';
  return (
    <article className={`registro registro--${registro.estado}`}>
      <header className="registro__encabezado">
        <strong>{formatearFechaHora(registro.creadoEn)} h · {registro.profesional.nombre}</strong>
        <span className={`registro__estado registro__estado--${registro.estado}`}>
          {esBorrador ? 'Borrador (solo lo ves vos)' : `Firmado ${formatearFechaHora(registro.firmadoEn)} h`}
        </span>
      </header>

      {original && (
        <p className="registro__enmienda">
          Enmienda del registro del {formatearFechaHora(original.creadoEn)} h ({original.profesional.nombre})
        </p>
      )}

      <dl className="registro__contenido">
        <dt>Motivo</dt>
        <dd>{registro.motivo}</dd>
        {registro.antecedentes && (
          <>
            <dt>Antecedentes</dt>
            <dd>{registro.antecedentes}</dd>
          </>
        )}
        <dt>Evolución</dt>
        <dd>{registro.evolucion}</dd>
        {registro.indicaciones && (
          <>
            <dt>Indicaciones</dt>
            <dd>{registro.indicaciones}</dd>
          </>
        )}
      </dl>

      <div className="registro__acciones">
        {esBorrador && esMio && (
          <>
            <button type="button" onClick={() => onEditar(registro)}>Editar</button>
            <button type="button" className="registro__firmar" onClick={() => onFirmar(registro)}>Firmar</button>
          </>
        )}
        {!esBorrador && (
          <button type="button" className="historia__boton-secundario" onClick={() => onEnmendar(registro)}>
            Enmendar
          </button>
        )}
      </div>
    </article>
  );
}

// ---------- Página ----------
function HistoriaClinica() {
  const { pacienteId } = useParams();
  const [parametros] = useSearchParams();
  const turnoId = parametros.get('turno'); // viene desde la agenda: ?turno=...

  const [historia, setHistoria] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [modo, setModo] = useState(null); // null | {tipo:'nuevo'} | {tipo:'editar', registro} | {tipo:'enmendar', registro}
  const [agregandoDato, setAgregandoDato] = useState(false);

  useEffect(() => {
    obtenerHistoria(pacienteId)
      .then(setHistoria)
      .catch((err) => setError(err.message))
      .finally(() => setCargando(false));
  }, [pacienteId]);

  // Actualizamos la lista local con lo que devuelve el servidor (sin volver a pedir toda la historia)
  function agregarRegistroALista(registro) {
    setHistoria((h) => ({ ...h, registros: [registro, ...h.registros] }));
  }
  function reemplazarRegistro(registro) {
    setHistoria((h) => ({ ...h, registros: h.registros.map((r) => (r.id === registro.id ? registro : r)) }));
  }

  function avisar(texto) {
    setError('');
    setMensaje(texto);
  }

  async function guardarFormulario(valores) {
    if (modo.tipo === 'nuevo') {
      const registro = await crearRegistro(pacienteId, { ...valores, ...(turnoDisponible && { turnoId }) });
      agregarRegistroALista(registro);
      avisar('Registro guardado como borrador. Revisalo y firmalo cuando esté listo.');
    } else if (modo.tipo === 'editar') {
      reemplazarRegistro(await editarRegistro(modo.registro.id, valores));
      avisar('Borrador actualizado.');
    } else {
      agregarRegistroALista(await crearEnmienda(modo.registro.id, valores));
      avisar('Enmienda guardada como borrador. Firmala para que quede en la historia.');
    }
    setModo(null);
  }

  async function firmar(registro) {
    const confirmado = window.confirm(
      'Una vez firmado, el registro NO se podrá modificar. Solo se podrán agregar enmiendas. ¿Firmar?'
    );
    if (!confirmado) return;
    try {
      reemplazarRegistro(await firmarRegistro(registro.id));
      avisar('Registro firmado.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function guardarDato(valores) {
    const dato = await agregarDato(pacienteId, valores);
    setHistoria((h) => ({ ...h, datos: [dato, ...h.datos] }));
    setAgregandoDato(false);
    avisar('Dato agregado.');
  }

  async function quitarDato(dato) {
    if (!window.confirm(`¿Quitar "${dato.descripcion}" de los datos relevantes?`)) return;
    try {
      await desactivarDato(dato.id);
      setHistoria((h) => ({ ...h, datos: h.datos.filter((d) => d.id !== dato.id) }));
      avisar('Dato quitado. Queda registrado en la auditoría.');
    } catch (err) {
      setError(err.message);
    }
  }

  if (cargando) return <p>Cargando historia clínica…</p>;
  if (!historia) return <p className="historia__error">{error}</p>;

  const { paciente, datos, registros, miProfesionalId } = historia;
  const turnoYaRegistrado = turnoId && registros.some((r) => r.turnoId === turnoId);
  const turnoDisponible = turnoId && !turnoYaRegistrado;

  return (
    <section className="historia">
      <Link to="/agenda">← Volver a mi agenda</Link>
      <h2>Historia clínica</h2>
      <p className="historia__paciente">
        <strong>{paciente.nombre}</strong> · DNI {paciente.dni} · {calcularEdad(paciente.fechaNacimiento)} años
      </p>

      {mensaje && <p className="historia__mensaje" role="status">{mensaje}</p>}
      {error && <p className="historia__error" role="alert">{error}</p>}

      {/* ----- Datos relevantes ----- */}
      <div className="historia__seccion">
        <div className="historia__titulo-seccion">
          <h3>Datos relevantes</h3>
          {!agregandoDato && (
            <button type="button" onClick={() => setAgregandoDato(true)}>+ Agregar dato</button>
          )}
        </div>

        {agregandoDato && <FormularioDato onGuardar={guardarDato} onCancelar={() => setAgregandoDato(false)} />}

        {datos.length === 0 ? (
          <p>No hay datos relevantes registrados.</p>
        ) : (
          <ul className="historia__datos">
            {datos.map((d) => (
              <li key={d.id} className={`dato dato--${d.tipo}`}>
                <span className="dato__tipo">{TIPOS[d.tipo]}</span>
                <span className="dato__descripcion">{d.descripcion}</span>
                <span className="dato__origen">{ORIGENES[d.origen]} · cargado por {d.cargadoPor}</span>
                <button type="button" className="historia__boton-secundario" onClick={() => quitarDato(d)}>Quitar</button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* ----- Registros clínicos ----- */}
      <div className="historia__seccion">
        <div className="historia__titulo-seccion">
          <h3>Registros</h3>
          {!modo && <button type="button" onClick={() => setModo({ tipo: 'nuevo' })}>+ Nuevo registro</button>}
        </div>

        {turnoYaRegistrado && (
          <p className="historia__aviso">El turno desde el que entraste ya tiene un registro clínico.</p>
        )}

        {modo && (
          <FormularioRegistro
            key={`${modo.tipo}-${modo.registro?.id ?? 'nuevo'}`}
            titulo={
              modo.tipo === 'nuevo'
                ? `Nuevo registro${turnoDisponible ? ' (vinculado al turno)' : ''}`
                : modo.tipo === 'editar'
                  ? 'Editar borrador'
                  : `Enmienda del registro de ${modo.registro.profesional.nombre}`
            }
            registroInicial={modo.tipo === 'editar' ? modo.registro : undefined}
            textoBoton={modo.tipo === 'editar' ? 'Guardar cambios' : 'Guardar borrador'}
            onGuardar={guardarFormulario}
            onCancelar={() => setModo(null)}
          />
        )}

        {registros.length === 0 ? (
          <p>Todavía no hay registros en esta historia.</p>
        ) : (
          registros.map((r) => (
            <TarjetaRegistro
              key={r.id}
              registro={r}
              original={r.enmiendaDeId ? registros.find((o) => o.id === r.enmiendaDeId) : null}
              esMio={r.profesional.id === miProfesionalId}
              onEditar={(registro) => setModo({ tipo: 'editar', registro })}
              onFirmar={firmar}
              onEnmendar={(registro) => setModo({ tipo: 'enmendar', registro })}
            />
          ))
        )}
      </div>
    </section>
  );
}

export default HistoriaClinica;