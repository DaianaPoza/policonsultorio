import { Link } from 'react-router';
import { useSesion } from '../../contexto/sesion/sesionContexto.js';
import { useDatos } from '../../hooks/useDatos.js';
import { NOMBRES_ROL } from '../../utilidades/menu.js';
import { listarMisTurnos } from '../../servicios/turnos.js';
import { listarMisCursos, listarCursosAsignados } from '../../servicios/cursos.js';
import { obtenerMiAgenda } from '../../servicios/agendaProfesional.js';
import { listarPacientes } from '../../servicios/pacientes.js';
import { fechaHoyArgentina, formatearFechaHora, formatearHora } from '../../utilidades/fechas.js';
import BarraProgreso from '../../componentes/barraProgreso/barraProgreso.jsx';
import './miPanel.css';

// Funciones de carga definidas FUERA de los componentes: así son estables para useDatos

async function cargarPanelPaciente() {
  const [turnos, cursos] = await Promise.all([listarMisTurnos(), listarMisCursos()]);
  const ahora = new Date();
  return {
    proximoTurno: turnos.find((t) => t.estado === 'reservado' && new Date(t.inicio) > ahora) ?? null,
    cursosActivos: cursos.filter((c) => c.estado === 'activa'),
    cursosPendientes: cursos.filter((c) => c.estado === 'pendiente_pago').length,
  };
}

async function cargarPanelProfesional() {
  const hoy = fechaHoyArgentina();
  const [turnosHoy, cursos] = await Promise.all([obtenerMiAgenda(hoy, hoy), listarCursosAsignados()]);
  const activos = turnosHoy.filter((t) => t.estado !== 'cancelado');
  const ahora = new Date();
  return {
    turnosHoy: activos,
    proximo: activos.find((t) => t.estado === 'reservado' && new Date(t.inicio) > ahora) ?? null,
    cursos,
  };
}

async function cargarPanelAdministrativo() {
  const pacientes = await listarPacientes();
  return { totalPacientes: pacientes.length };
}

// ---------- Panel del paciente ----------
function PanelPaciente() {
  const { datos, cargando, error } = useDatos(cargarPanelPaciente);
  if (cargando) return <p>Cargando…</p>;
  if (error) return <p className="mensaje-error">{error}</p>;

  const { proximoTurno, cursosActivos, cursosPendientes } = datos;

  return (
    <div className="panel__grilla">
      <article className="tarjeta panel__tarjeta">
        <h3>Próximo turno</h3>
        {proximoTurno ? (
          <>
            <p className="panel__destacado">{formatearFechaHora(proximoTurno.inicio)} h</p>
            <p>{proximoTurno.profesional.nombre} · {proximoTurno.especialidad}</p>
            <Link to="/turnos/mios">Ver mis turnos →</Link>
          </>
        ) : (
          <>
            <p>No tenés turnos próximos.</p>
            <Link to="/turnos/nuevo">Sacar un turno →</Link>
          </>
        )}
      </article>

      <article className="tarjeta panel__tarjeta">
        <h3>Mis cursos</h3>
        {cursosActivos.length === 0 && <p>No tenés cursos activos.</p>}
        {cursosActivos.slice(0, 2).map((c) => (
          <div key={c.inscripcionId} className="panel__curso">
            <Link to={`/cursos/${c.curso.id}`}>{c.curso.titulo}</Link>
            <BarraProgreso completadas={c.progreso.completadas} total={c.progreso.totalClases} />
          </div>
        ))}
        {cursosPendientes > 0 && <p className="aviso">{cursosPendientes} inscripción(es) pendiente(s) de pago.</p>}
        <Link to="/cursos">Ver todos mis cursos →</Link>
      </article>

      <article className="tarjeta panel__tarjeta">
        <h3>Accesos rápidos</h3>
        <div className="panel__accesos">
          <Link to="/turnos/nuevo">Sacar turno</Link>
          <Link to="/mi-historia">Mi historia</Link>
          <Link to="/mis-datos">Mis datos</Link>
        </div>
      </article>
    </div>
  );
}

// ---------- Panel del profesional ----------
function PanelProfesional() {
  const { datos, cargando, error } = useDatos(cargarPanelProfesional);
  if (cargando) return <p>Cargando…</p>;
  if (error) return <p className="mensaje-error">{error}</p>;

  const { turnosHoy, proximo, cursos } = datos;

  return (
    <div className="panel__grilla">
      <article className="tarjeta panel__tarjeta">
        <h3>Turnos de hoy</h3>
        <p className="panel__numero">{turnosHoy.length}</p>
        {proximo ? (
          <p>Próximo: <strong>{formatearHora(proximo.inicio)}</strong> · {proximo.paciente.nombre}</p>
        ) : (
          <p>No quedan turnos pendientes hoy.</p>
        )}
        <Link to="/agenda">Ir a mi agenda →</Link>
      </article>

      <article className="tarjeta panel__tarjeta">
        <h3>Cursos a cargo</h3>
        {cursos.length === 0 ? (
          <p>No tenés cursos asignados.</p>
        ) : (
          <ul className="panel__lista">
            {cursos.map((c) => (
              <li key={c.id}>
                <Link to={`/cursos/${c.id}/entregas`}>{c.titulo}</Link> · {c.inscriptos} inscripto(s)
              </li>
            ))}
          </ul>
        )}
        <Link to="/cursos-a-cargo">Ver cursos a cargo →</Link>
      </article>

      <article className="tarjeta panel__tarjeta">
        <h3>Accesos rápidos</h3>
        <div className="panel__accesos">
          <Link to="/agenda">Mi agenda</Link>
          <Link to="/pacientes/nuevo">Nuevo paciente</Link>
        </div>
      </article>
    </div>
  );
}

// ---------- Panel de recepción y administración ----------
function PanelAdministrativo() {
  const { datos, cargando, error } = useDatos(cargarPanelAdministrativo);
  if (cargando) return <p>Cargando…</p>;
  if (error) return <p className="mensaje-error">{error}</p>;

  return (
    <div className="panel__grilla">
      <article className="tarjeta panel__tarjeta">
        <h3>Pacientes</h3>
        <p className="panel__numero">{datos.totalPacientes}</p>
        <Link to="/pacientes">Ver listado →</Link>
      </article>

      <article className="tarjeta panel__tarjeta">
        <h3>Cursos</h3>
        <p>Inscribí pacientes y registrá pagos.</p>
        <Link to="/inscripciones">Ir a inscripciones →</Link>
      </article>

      <article className="tarjeta panel__tarjeta">
        <h3>Accesos rápidos</h3>
        <div className="panel__accesos">
          <Link to="/pacientes/nuevo">Nuevo paciente</Link>
          <Link to="/inscripciones">Inscripciones</Link>
        </div>
      </article>
    </div>
  );
}

// ---------- Página ----------
function MiPanel() {
  const { usuario, rolActivo } = useSesion();

  return (
    <section className="panel">
      <h1 className="panel__saludo">Hola, {usuario.nombre}</h1>
      <p className="panel__subtitulo">
        {usuario.roles.length > 1
          ? `Estás usando la plataforma como ${NOMBRES_ROL[rolActivo]}. Podés cambiarlo desde "Ver como".`
          : NOMBRES_ROL[rolActivo]}
      </p>

      {rolActivo === 'paciente' && <PanelPaciente />}
      {rolActivo === 'profesional' && <PanelProfesional />}
      {(rolActivo === 'recepcion' || rolActivo === 'admin') && <PanelAdministrativo />}
    </section>
  );
}

export default MiPanel;