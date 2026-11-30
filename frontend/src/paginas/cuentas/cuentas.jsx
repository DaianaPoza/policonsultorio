import { useEffect, useState } from 'react';
import { listarCuentas, crearCuenta, cambiarRoles, cambiarEstadoCuenta } from '../../servicios/admin.js';
import { listarEspecialidades } from '../../servicios/agenda.js';
import { estadoDemo } from '../../servicios/auth.js'; // 16C
import { useSesion } from '../../contexto/sesion/sesionContexto.js';
import { NOMBRES_ROL } from '../../utilidades/menu.js';
import ListaCasillas from '../../componentes/listaCasillas/listaCasillas.jsx';
import './cuentas.css';

const normalizar = (texto) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Convierte los "detalles" del servidor en { campo: mensaje }
const leerErrores = (err) => Object.fromEntries((err.detalles ?? []).map((d) => [d.campo, d.mensaje]));

const FICHA_PROFESIONAL_VACIA = { matricula: '', especialidadIds: [] };
const FICHA_PACIENTE_VACIA = { dni: '', fechaNacimiento: '', telefono: '' };

function ErrorCampo({ texto }) {
  return texto ? <span className="campo-error">{texto}</span> : null;
}

/* Datos que necesita una cuenta para tener el rol profesional */
function CamposProfesional({ ficha, onCambiar, especialidades, errores }) {
  return (
    <div className="cuentas__subformulario">
      <p className="cuentas__subtitulo">Datos profesionales</p>
      <label>
        Matrícula
        <input value={ficha.matricula} placeholder="MN 100004" onChange={(e) => onCambiar({ ...ficha, matricula: e.target.value })} />
        <ErrorCampo texto={errores['profesional.matricula']} />
      </label>
      <ListaCasillas
        leyenda="Especialidades"
        opciones={especialidades.map((e) => ({ valor: e.id, texto: e.nombre }))}
        seleccionados={ficha.especialidadIds}
        onCambiar={(ids) => onCambiar({ ...ficha, especialidadIds: ids })}
        error={errores['profesional.especialidadIds']}
      />
    </div>
  );
}

/* Datos que necesita una cuenta para tener el rol paciente */
function CamposPaciente({ ficha, onCambiar, errores }) {
  return (
    <div className="cuentas__subformulario">
      <p className="cuentas__subtitulo">Ficha de paciente</p>
      <label>
        DNI
        <input value={ficha.dni} onChange={(e) => onCambiar({ ...ficha, dni: e.target.value })} />
        <ErrorCampo texto={errores['paciente.dni']} />
      </label>
      <label>
        Fecha de nacimiento
        <input type="date" value={ficha.fechaNacimiento} onChange={(e) => onCambiar({ ...ficha, fechaNacimiento: e.target.value })} />
        <ErrorCampo texto={errores['paciente.fechaNacimiento']} />
      </label>
      <label>
        Teléfono (opcional)
        <input type="tel" value={ficha.telefono} onChange={(e) => onCambiar({ ...ficha, telefono: e.target.value })} />
      </label>
    </div>
  );
}

/* ------------------------------------------------------------------ */
function FormularioNuevaCuenta({ especialidades, onCreada, onCancelar }) {
  const [valores, setValores] = useState({ nombre: '', email: '', claveTemporal: '' });
  const [roles, setRoles] = useState([]);
  const [fichaProfesional, setFichaProfesional] = useState(FICHA_PROFESIONAL_VACIA);
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [guardando, setGuardando] = useState(false);

  function manejarCambio(e) {
    setValores({ ...valores, [e.target.name]: e.target.value });
  }

  async function manejarEnvio(e) {
    e.preventDefault();
    setErrores({});
    setErrorGeneral('');
    setGuardando(true);
    try {
      const datos = { ...valores, roles, ...(roles.includes('profesional') && { profesional: fichaProfesional }) };
      onCreada(await crearCuenta(datos));
    } catch (err) {
      setErrores(leerErrores(err));
      setErrorGeneral(err.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form className="tarjeta cuentas__formulario" onSubmit={manejarEnvio} noValidate>
      <h2>Nueva cuenta de personal</h2>
      <p className="cuentas__ayuda">Los pacientes se crean desde “Nuevo paciente”, porque necesitan DNI y fecha de nacimiento.</p>

      <label>
        Nombre y apellido
        <input name="nombre" value={valores.nombre} onChange={manejarCambio} />
        <ErrorCampo texto={errores.nombre} />
      </label>
      <label>
        Email
        <input name="email" type="email" value={valores.email} onChange={manejarCambio} />
        <ErrorCampo texto={errores.email} />
      </label>
      <label>
        Contraseña temporal
        <input name="claveTemporal" type="text" autoComplete="off" value={valores.claveTemporal} onChange={manejarCambio} />
        <ErrorCampo texto={errores.claveTemporal} />
      </label>

      <ListaCasillas
        leyenda="Roles"
        opciones={['profesional', 'recepcion', 'admin'].map((r) => ({ valor: r, texto: NOMBRES_ROL[r] }))}
        seleccionados={roles}
        onCambiar={setRoles}
        error={errores.roles || errores['roles.0']}
      />

      {roles.includes('profesional') && (
        <CamposProfesional ficha={fichaProfesional} onCambiar={setFichaProfesional} especialidades={especialidades} errores={errores} />
      )}
      <ErrorCampo texto={errores.profesional} />

      {errorGeneral && <p className="mensaje-error" role="alert">{errorGeneral}</p>}
      <div className="cuentas__botones">
        <button type="submit" disabled={guardando || roles.length === 0}>{guardando ? 'Creando…' : 'Crear cuenta'}</button>
        <button type="button" className="boton-secundario" onClick={onCancelar}>Cancelar</button>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
function FormularioRoles({ cuenta, especialidades, onGuardada, onCancelar }) {
  const [roles, setRoles] = useState(cuenta.roles);
  const [fichaProfesional, setFichaProfesional] = useState(FICHA_PROFESIONAL_VACIA);
  const [fichaPaciente, setFichaPaciente] = useState(FICHA_PACIENTE_VACIA);
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [guardando, setGuardando] = useState(false);

  // Solo pedimos la ficha si se AGREGA el rol y la cuenta todavía no la tiene
  const pideProfesional = roles.includes('profesional') && !cuenta.profesional;
  const pidePaciente = roles.includes('paciente') && !cuenta.pacienteId;

  async function guardar(e) {
    e.preventDefault();
    setErrores({});
    setErrorGeneral('');
    setGuardando(true);
    try {
      const datos = {
        roles,
        ...(pideProfesional && { profesional: fichaProfesional }),
        ...(pidePaciente && { paciente: fichaPaciente }),
      };
      onGuardada(await cambiarRoles(cuenta.id, datos));
    } catch (err) {
      setErrores(leerErrores(err));
      setErrorGeneral(err.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form className="cuentas__roles" onSubmit={guardar} noValidate>
      <ListaCasillas
        leyenda="Roles de la cuenta"
        opciones={['paciente', 'profesional', 'recepcion', 'admin'].map((r) => ({ valor: r, texto: NOMBRES_ROL[r] }))}
        seleccionados={roles}
        onCambiar={setRoles}
        error={errores.roles}
      />
      {pideProfesional && (
        <CamposProfesional ficha={fichaProfesional} onCambiar={setFichaProfesional} especialidades={especialidades} errores={errores} />
      )}
      {pidePaciente && <CamposPaciente ficha={fichaPaciente} onCambiar={setFichaPaciente} errores={errores} />}

      <p className="cuentas__ayuda">Al guardar se cierran las sesiones abiertas de esta persona.</p>
      {errorGeneral && <p className="mensaje-error" role="alert">{errorGeneral}</p>}
      <div className="cuentas__botones">
        <button type="submit" disabled={guardando || roles.length === 0}>{guardando ? 'Guardando…' : 'Guardar roles'}</button>
        <button type="button" className="boton-secundario" onClick={onCancelar}>Cancelar</button>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
function Cuentas() {
  const { usuario } = useSesion();
  const [cuentas, setCuentas] = useState([]);
  const [especialidades, setEspecialidades] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [creando, setCreando] = useState(false);
  const [editandoId, setEditandoId] = useState(null);
  const [cambiandoId, setCambiandoId] = useState(null);
  const [errorCuenta, setErrorCuenta] = useState({ id: null, texto: '' }); // 16C: error dentro de la tarjeta
  const [protegidas, setProtegidas] = useState([]); // 16C: emails de las cuentas demo

  useEffect(() => {
    Promise.all([listarCuentas(), listarEspecialidades()])
      .then(([datosCuentas, datosEspecialidades]) => {
        setCuentas(datosCuentas);
        setEspecialidades(datosEspecialidades);
      })
      .catch((err) => setError(err.message))
      .finally(() => setCargando(false));

    // 16C: solo para mostrar la etiqueta. Quien realmente lo impide es el servidor.
    estadoDemo()
      .then((demo) => setProtegidas(demo?.cuentasProtegidas ?? []))
      .catch(() => {});
  }, []);

  function reemplazar(actualizada) {
    setCuentas((actuales) => actuales.map((c) => (c.id === actualizada.id ? actualizada : c)));
  }

  async function alternarEstado(cuenta) {
    const pregunta = cuenta.activo
      ? `¿Desactivar la cuenta de ${cuenta.nombre}? No podrá ingresar, pero sus datos y registros se conservan.`
      : `¿Reactivar la cuenta de ${cuenta.nombre}?`;
    if (!window.confirm(pregunta)) return;

    setCambiandoId(cuenta.id);
    setError('');
    setMensaje('');
    setErrorCuenta({ id: null, texto: '' });
    try {
      const actualizada = await cambiarEstadoCuenta(cuenta.id, !cuenta.activo);
      reemplazar(actualizada);
      setMensaje(actualizada.activo ? `Cuenta de ${actualizada.nombre} reactivada.` : `Cuenta de ${actualizada.nombre} desactivada.`);
    } catch (err) {
      setErrorCuenta({ id: cuenta.id, texto: err.message }); // 16C: el error se ve en la tarjeta
    } finally {
      setCambiandoId(null);
    }
  }

  if (cargando) return <p>Cargando cuentas…</p>;

  const termino = normalizar(busqueda.trim());
  const filtradas = termino
    ? cuentas.filter((c) => normalizar(c.nombre).includes(termino) || c.email.includes(termino))
    : cuentas;

  return (
    <section className="cuentas">
      <div className="cuentas__encabezado">
        <h2>Cuentas ({cuentas.length})</h2>
        {!creando && (
          <button type="button" onClick={() => { setMensaje(''); setCreando(true); }}>
            + Nueva cuenta
          </button>
        )}
      </div>

      <div aria-live="polite">
        {mensaje && <p className="mensaje-ok">{mensaje}</p>}
        {error && <p className="mensaje-error">{error}</p>}
      </div>

      {creando && (
        <FormularioNuevaCuenta
          especialidades={especialidades}
          onCreada={(nueva) => {
            setCuentas((actuales) => [...actuales, nueva].sort((a, b) => a.nombre.localeCompare(b.nombre)));
            setCreando(false);
            setMensaje(`Cuenta de ${nueva.nombre} creada. Ya puede ingresar con la contraseña temporal.`);
          }}
          onCancelar={() => setCreando(false)}
        />
      )}

      <input
        type="search"
        className="cuentas__buscador"
        placeholder="Buscar por nombre o email"
        aria-label="Buscar por nombre o email"
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
      />

      <ul className="cuentas__lista">
        {filtradas.map((cuenta) => {
          const esLaMia = cuenta.id === usuario?.id;
          const esDemo = protegidas.includes(cuenta.email); // 16C
          return (
            <li key={cuenta.id} className={`tarjeta cuentas__item ${cuenta.activo ? '' : 'cuentas__item--inactiva'}`}>
              <div className="cuentas__cabecera">
                <div>
                  <strong>{cuenta.nombre}</strong>
                  {esLaMia && <span className="cuentas__vos"> (vos)</span>}
                  <div className="cuentas__email">{cuenta.email}</div>
                </div>
                {!cuenta.activo && <span className="cuentas__inactiva">Desactivada</span>}
                {esDemo && <span className="etiqueta">Cuenta demo</span>}
              </div>

              <div className="cuentas__chips">
                {cuenta.roles.map((r) => (
                  <span key={r} className={`cuentas__rol cuentas__rol--${r}`}>{NOMBRES_ROL[r]}</span>
                ))}
              </div>

              {cuenta.profesional && (
                <p className="cuentas__detalle">
                  {cuenta.profesional.matricula} · {cuenta.profesional.especialidades.map((e) => e.nombre).join(', ')}
                </p>
              )}

              {esDemo ? (
                // 16C: en vez de botones que después fallan, lo explicamos de entrada
                <p className="cuentas__ayuda">
                  Cuenta de demostración: no se puede modificar, así la demo sigue funcionando para todos. Probá crear
                  una cuenta nueva con “+ Nueva cuenta”.
                </p>
              ) : editandoId === cuenta.id ? (
                <FormularioRoles
                  cuenta={cuenta}
                  especialidades={especialidades}
                  onGuardada={(actualizada) => {
                    reemplazar(actualizada);
                    setEditandoId(null);
                    setMensaje(`Roles de ${actualizada.nombre} actualizados.`);
                  }}
                  onCancelar={() => setEditandoId(null)}
                />
              ) : (
                <>
                  <div className="cuentas__botones">
                    <button type="button" className="boton-secundario" onClick={() => { setMensaje(''); setEditandoId(cuenta.id); }}>
                      Editar roles
                    </button>
                    {!esLaMia && (
                      <button
                        type="button"
                        className={cuenta.activo ? 'boton-peligro' : ''}
                        disabled={cambiandoId === cuenta.id}
                        onClick={() => alternarEstado(cuenta)}
                      >
                        {cuenta.activo ? 'Desactivar' : 'Reactivar'}
                      </button>
                    )}
                  </div>
                  {errorCuenta.id === cuenta.id && (
                    <p className="mensaje-error" role="alert">{errorCuenta.texto}</p>
                  )}
                </>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default Cuentas;