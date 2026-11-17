import { useEffect, useState } from 'react';
import { useParams, useSearchParams, Link } from 'react-router';
import { Plus, TriangleAlert } from 'lucide-react';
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

// "Ana Martínez" → "AM"
const iniciales = (nombre) => nombre.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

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
      <select name="tipo" value={valores.tipo} onChange={manejarCambio} aria-label="Tipo">
        <option value="alergia">Alergia</option>
        <option value="medicacion">Medicación</option>
        <option value="antecedente">Antecedente</option>
      </select>
      <input name="descripcion" placeholder="Descripción" value={valores.descripcion} onChange={manejarCambio} aria-label="Descripción" />
      <select name="origen" value={valores.origen} onChange={manejarCambio} aria-label="Origen">
        <option value="paciente">Referido por el paciente</option>
        <option value="profesional">Registrado por profesional</option>
      </select>
      <div className="historia__botones">
        <button type="submit" disabled={guardando}>Agregar</button>
        <button type="button" className="boton-secundario" onClick={onCancelar}>Cancelar</button>
      </div>
      {error && <p className="mensaje-error historia__error-formulario">{error}</p>}
    </form>
  );
}

// ---------- Tarjeta de un registro clínico ----------
function TarjetaRegistro({ registro, original, esMio, onEditar, onFirmar, onEnmendar }) {
  const esBorrador = registro.estado === 'borrador';
  return (
    <article className={`registro registro--${registro.estado}`}>
      <header className="registro__encabezado">
        <div>
          <strong>{formatearFechaHora(registro.creadoEn)} h</strong>
          <span className="registro__autor">{registro.profesional.nombre}</span>
        </div>
        <span className={`insignia ${esBorrador ? 'insignia--aviso' : 'insignia--ok'}`}>
          {esBorrador ? 'Borrador · solo lo ves vos' : `Firmado ${formatearFechaHora(registro.firmadoEn)} h`}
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

      {(esBorrador ? esMio : true) && (
        <div className="registro__acciones">
          {esBorrador && esMio && (
            <>
              <button type="button" className="boton-secundario boton-chico" onClick={() => onEditar(registro)}>Editar</button>
              <button type="button" className="boton-chico" onClick={() => onFirmar(registro)}>Firmar</button>
            </>
          )}
          {!esBorrador && (
            <button type="button" className="boton-texto boton-chico" onClick={() => onEnmendar(registro)}>
              Agregar enmienda
            </button>
          )}
        </div>
      )}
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
  if (!historia) return <p className="mensaje-error">{error}</p>;

  const { paciente, datos, registros, miProfesionalId } = historia;
  const turnoYaRegistrado = turnoId && registros.some((r) => r.turnoId === turnoId);
  const turnoDisponible = turnoId && !turnoYaRegistrado;
  const alergias = datos.filter((d) => d.tipo === 'alergia');

  return (
    <section className="historia">
      <Link to="/agenda" className="historia__volver">← Volver a mi agenda</Link>

      {/* ----- Paciente ----- */}
      <header className="tarjeta historia__paciente">
        <span className="historia__avatar" aria-hidden="true">{iniciales(paciente.nombre)}</span>
        <div>
          <p className="etiqueta-seccion">Historia clínica</p>
          <h1>{paciente.nombre}</h1>
          <p className="historia__datos-paciente">DNI {paciente.dni} · {calcularEdad(paciente.fechaNacimiento)} años</p>
        </div>
      </header>

      {/* Las alergias se ven siempre arriba: es lo primero que hay que saber */}
      {alergias.length > 0 && (
        <p className="historia__alergias" role="note">
          <TriangleAlert size={18} aria-hidden="true" />
          <span><strong>Alergias:</strong> {alergias.map((a) => a.descripcion).join(' · ')}</span>
        </p>
      )}

      <div aria-live="polite">
        {mensaje && <p className="mensaje-ok">{mensaje}</p>}
        {error && <p className="mensaje-error">{error}</p>}
      </div>

      {/* ----- Datos relevantes ----- */}
      <div className="tarjeta historia__seccion">
        <div className="historia__titulo-seccion">
          <h2>Datos relevantes</h2>
          {!agregandoDato && (
            <button type="button" className="boton-secundario boton-chico" onClick={() => setAgregandoDato(true)}>
              <Plus size={16} aria-hidden="true" /> Agregar dato
            </button>
          )}
        </div>

        {agregandoDato && <FormularioDato onGuardar={guardarDato} onCancelar={() => setAgregandoDato(false)} />}

        {datos.length === 0 ? (
          <p className="historia__vacio">No hay datos relevantes registrados.</p>
        ) : (
          <ul className="historia__datos">
            {datos.map((d) => (
              <li key={d.id} className={`dato dato--${d.tipo}`}>
                <span className="dato__tipo">{TIPOS[d.tipo]}</span>
                <div className="dato__texto">
                  <span>{d.descripcion}</span>
                  <small>{ORIGENES[d.origen]} · cargado por {d.cargadoPor}</small>
                </div>
                <button type="button" className="boton-texto boton-chico" onClick={() => quitarDato(d)}>Quitar</button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* ----- Registros clínicos ----- */}
      <div className="historia__seccion">
        <div className="historia__titulo-seccion">
          <h2>Registros</h2>
          {!modo && (
            <button type="button" className="boton-chico" onClick={() => setModo({ tipo: 'nuevo' })}>
              <Plus size={16} aria-hidden="true" /> Nuevo registro
            </button>
          )}
        </div>

        {turnoYaRegistrado && <p className="aviso">El turno desde el que entraste ya tiene un registro clínico.</p>}

        {modo && (
          <div className="tarjeta">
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
          </div>
        )}

        {registros.length === 0 ? (
          <p className="historia__vacio">Todavía no hay registros en esta historia.</p>
        ) : (
          <div className="historia__registros">
            {registros.map((r) => (
              <TarjetaRegistro
                key={r.id}
                registro={r}
                original={r.enmiendaDeId ? registros.find((o) => o.id === r.enmiendaDeId) : null}
                esMio={r.profesional.id === miProfesionalId}
                onEditar={(registro) => setModo({ tipo: 'editar', registro })}
                onFirmar={firmar}
                onEnmendar={(registro) => setModo({ tipo: 'enmendar', registro })}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export default HistoriaClinica;