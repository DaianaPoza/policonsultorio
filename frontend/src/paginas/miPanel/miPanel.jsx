import { Link } from 'react-router';
import { ArrowRight, CalendarPlus } from 'lucide-react';
import { useSesion } from '../../contexto/sesion/sesionContexto.js';
import { useDatos } from '../../hooks/useDatos.js';
import { MENU_POR_ROL, NOMBRES_ROL } from '../../utilidades/menu.js';
import { listarMisTurnos } from '../../servicios/turnos.js';
import { listarMisCursos, listarCursosAsignados } from '../../servicios/cursos.js';
import { obtenerMiAgenda } from '../../servicios/agendaProfesional.js';
import { listarPacientes } from '../../servicios/pacientes.js';
import { fechaHoyArgentina, formatearHora } from '../../utilidades/fechas.js';
import BarraProgreso from '../../componentes/barraProgreso/barraProgreso.jsx';
import './miPanel.css';

const ZONA = 'America/Argentina/Buenos_Aires';

// Fecha en formato "calendario": LUN / 23
function BloqueFecha({ instante }) {
  const fecha = new Date(instante);
  const dia = fecha.toLocaleDateString('es-AR', { weekday: 'short', timeZone: ZONA }).replace('.', '');
  const numero = fecha.toLocaleDateString('es-AR', { day: 'numeric', timeZone: ZONA });
  const mes = fecha.toLocaleDateString('es-AR', { month: 'short', timeZone: ZONA }).replace('.', '');
  return (
    <div className="bloque-fecha" aria-hidden="true">
      <span>{dia}</span>
      <strong>{numero}</strong>
      <span>{mes}</span>
    </div>
  );
}

// Funciones de carga definidas FUERA de los componentes: así son estables para useDatos

async function cargarPanelPaciente() {
  const [turnos, cursos] = await Promise.all([listarMisTurnos(), listarMisCursos()]);
  const ahora = new Date();
  return {
    proximos: turnos.filter((t) => t.estado === 'reservado' && new Date(t.inicio) > ahora).slice(0, 3),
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
    pendientes: activos.filter((t) => t.estado === 'reservado' && new Date(t.inicio) > ahora),
    cursos,
  };
}

async function cargarPanelAdministrativo() {
  const pacientes = await listarPacientes();
  return { totalPacientes: pacientes.length };
}

function Estado({ cargando, error }) {
  if (cargando) return <p className="panel__cargando">Cargando…</p>;
  if (error) return <p className="mensaje-error">{error}</p>;
  return null;
}

// ---------- Resumen del paciente ----------
function ResumenPaciente() {
  const { datos, cargando, error } = useDatos(cargarPanelPaciente);
  if (cargando || error) return <Estado cargando={cargando} error={error} />;
  const { proximos, cursosActivos, cursosPendientes } = datos;

  return (
    <div className="panel__resumen">
      <article className="tarjeta panel__tarjeta">
        <div className="panel__cabecera">
          <h2>Próximos turnos</h2>
          <Link to="/turnos/mios">Ver todos</Link>
        </div>
        {proximos.length === 0 ? (
          <div className="panel__vacio">
            <p>No tenés turnos próximos.</p>
            <Link to="/turnos/nuevo" className="panel__boton">
              <CalendarPlus size={18} aria-hidden="true" /> Sacar turno
            </Link>
          </div>
        ) : (
          <ul className="panel__lista">
            {proximos.map((t) => (
              <li key={t.id}>
                <BloqueFecha instante={t.inicio} />
                <div className="panel__texto">
                  <strong>{formatearHora(t.inicio)} h · {t.especialidad}</strong>
                  <span>{t.profesional.nombre}</span>
                </div>
                <span className="estado estado--reservado">Reservado</span>
              </li>
            ))}
          </ul>
        )}
      </article>

      <article className="tarjeta panel__tarjeta">
        <div className="panel__cabecera">
          <h2>Mis cursos</h2>
          <Link to="/cursos">Ver todos</Link>
        </div>
        {cursosActivos.length === 0 && <p className="panel__suave">No tenés cursos activos.</p>}
        {cursosActivos.slice(0, 3).map((c) => (
          <div key={c.inscripcionId} className="panel__curso">
            <Link to={`/cursos/${c.curso.id}`}>{c.curso.titulo}</Link>
            <BarraProgreso completadas={c.progreso.completadas} total={c.progreso.totalClases} />
          </div>
        ))}
        {cursosPendientes > 0 && <p className="aviso">{cursosPendientes} inscripción(es) pendiente(s) de pago.</p>}
      </article>
    </div>
  );
}

// ---------- Resumen del profesional ----------
function ResumenProfesional() {
  const { datos, cargando, error } = useDatos(cargarPanelProfesional);
  if (cargando || error) return <Estado cargando={cargando} error={error} />;
  const { turnosHoy, pendientes, cursos } = datos;

  return (
    <div className="panel__resumen">
      <article className="tarjeta panel__tarjeta">
        <div className="panel__cabecera">
          <h2>Hoy</h2>
          <Link to="/agenda">Mi agenda</Link>
        </div>
        <div className="panel__cifras">
          <div><strong className="panel__numero">{turnosHoy.length}</strong><span>turnos</span></div>
          <div><strong className="panel__numero">{pendientes.length}</strong><span>por atender</span></div>
        </div>
        {pendientes.length > 0 && (
          <ul className="panel__lista">
            {pendientes.slice(0, 3).map((t) => (
              <li key={t.id}>
                <span className="panel__hora">{formatearHora(t.inicio)}</span>
                <div className="panel__texto">
                  <strong>{t.paciente.nombre}</strong>
                  <span>{t.especialidad}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </article>

      <article className="tarjeta panel__tarjeta">
        <div className="panel__cabecera">
          <h2>Cursos a cargo</h2>
          <Link to="/cursos-a-cargo">Ver todos</Link>
        </div>
        {cursos.length === 0 ? (
          <p className="panel__suave">No tenés cursos asignados.</p>
        ) : (
          <ul className="panel__lista">
            {cursos.map((c) => (
              <li key={c.id}>
                <div className="panel__texto">
                  <Link to={`/cursos/${c.id}/entregas`}>{c.titulo}</Link>
                  <span>{c.inscriptos} inscripto(s)</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </article>
    </div>
  );
}

// ---------- Resumen de recepción y administración ----------
function ResumenAdministrativo() {
  const { datos, cargando, error } = useDatos(cargarPanelAdministrativo);
  if (cargando || error) return <Estado cargando={cargando} error={error} />;

  return (
    <div className="panel__resumen">
      <article className="tarjeta panel__tarjeta">
        <div className="panel__cabecera">
          <h2>Pacientes</h2>
          <Link to="/pacientes">Ver listado</Link>
        </div>
        <div className="panel__cifras">
          <div><strong className="panel__numero">{datos.totalPacientes}</strong><span>registrados</span></div>
        </div>
      </article>
    </div>
  );
}

// ---------- Página ----------
function MiPanel() {
  const { usuario, rolActivo } = useSesion();
  const accesos = MENU_POR_ROL[rolActivo] ?? [];
  const primerNombre = usuario.nombre.replace(/^(Dr|Dra|Lic)\.\s*/i, '').split(' ')[0];

  return (
    <section className="panel">
      <header className="panel__encabezado">
        <h1>Hola, {primerNombre}</h1>
        <p>
          {usuario.roles.length > 1
            ? `Estás usando la plataforma como ${NOMBRES_ROL[rolActivo]}. Podés cambiarlo desde "Ver como", en el menú.`
            : `${NOMBRES_ROL[rolActivo]} · ¿Qué querés hacer hoy?`}
        </p>
      </header>

      <div>
        <p className="etiqueta-seccion">Resumen</p>
        {rolActivo === 'paciente' && <ResumenPaciente />}
        {rolActivo === 'profesional' && <ResumenProfesional />}
        {(rolActivo === 'recepcion' || rolActivo === 'admin') && <ResumenAdministrativo />}
      </div>

      <div>
        <p className="etiqueta-seccion">Accesos</p>
        <div className="accesos">
          {accesos.map((acceso) => {
            const Icono = acceso.icono;
            return (
              <Link key={acceso.a} to={acceso.a} className={`acceso acceso--${acceso.area}`}>
                <span className="acceso__icono" aria-hidden="true">
                  <Icono size={20} />
                </span>
                <span className="acceso__titulo">{acceso.texto}</span>
                <span className="acceso__descripcion">{acceso.descripcion}</span>
                <ArrowRight size={16} className="acceso__flecha" aria-hidden="true" />
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default MiPanel;