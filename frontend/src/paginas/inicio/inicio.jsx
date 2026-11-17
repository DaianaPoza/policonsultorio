import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import {
  ArrowRight,
  BookOpen,
  CalendarCheck,
  ClipboardList,
  Code,
  Database,
  FileCheck,
  GraduationCap,
  HeartPulse,
  KeyRound,
  Lock,
  ShieldCheck,
  Stethoscope,
  TriangleAlert,
  UserRound,
  Users,
} from 'lucide-react';
import { useSesion } from '../../contexto/sesion/sesionContexto.js';
import { estadoDemo, ingresarDemo } from '../../servicios/auth.js';
import EstadoApi from '../../componentes/estadoApi/estadoApi.jsx';
import './inicio.css';

// ----- Completá estos datos con los tuyos -----
const AUTORA = {
  nombre: 'Daiana',
  descripcion:
    'Médica traumatóloga y desarrolladora front-end. Diseñé y construí esta plataforma de punta a punta, combinando el conocimiento del día a día de un consultorio con buenas prácticas de desarrollo y seguridad.',
  linkedin: '', // ej.: 'https://www.linkedin.com/in/tu-usuario'
  github: '', // ej.: 'https://github.com/tu-usuario/policonsultorio'
};

const ROLES_DEMO = [
  {
    rol: 'paciente',
    titulo: 'Paciente',
    persona: 'Ana Martínez',
    icono: UserRound,
    area: 'turnos',
    puede: ['Saca turnos en un calendario', 'Hace cursos y entrega actividades', 'Consulta su historia clínica'],
  },
  {
    rol: 'profesional',
    titulo: 'Profesional',
    persona: 'Dr. Bruno Gómez',
    icono: Stethoscope,
    area: 'salud',
    puede: ['Ve su agenda del día', 'Escribe y firma evoluciones', 'Corrige entregas de sus cursos'],
  },
  {
    rol: 'recepcion',
    titulo: 'Recepción',
    persona: 'Rocío Sosa',
    icono: Users,
    area: 'cursos',
    puede: ['Da turnos por teléfono', 'Reprograma y cancela', 'Inscribe a cursos y cobra'],
  },
  {
    rol: 'admin',
    titulo: 'Administración',
    persona: 'Alicia Romero',
    icono: ClipboardList,
    area: 'gestion',
    puede: ['Crea cuentas y asigna roles', 'Configura agendas y bloqueos', 'Gestiona cursos y contenidos'],
  },
];

const FUNCIONES = [
  { icono: CalendarCheck, area: 'turnos', titulo: 'Turnos sin superposiciones', texto: 'Calendario con días de atención, bloqueos por vacaciones y reprogramación. La base de datos impide dos turnos en el mismo horario.' },
  { icono: HeartPulse, area: 'salud', titulo: 'Historia clínica', texto: 'Evoluciones en borrador y firmadas. Lo firmado no se edita: se corrige con enmiendas, y cada acceso queda auditado.' },
  { icono: GraduationCap, area: 'cursos', titulo: 'Cursos para pacientes', texto: 'Módulos, clases y actividades. Acceso solo con pago registrado, progreso por clase y devoluciones del profesional.' },
  { icono: BookOpen, area: 'cursos', titulo: 'Biblioteca educativa', texto: 'Artículos públicos o exclusivos para pacientes, con estados borrador, publicado y archivado.' },
  { icono: Users, area: 'gestion', titulo: 'Roles combinables', texto: 'Paciente, profesional, recepción y administración. Una misma persona puede tener varios roles.' },
  { icono: CalendarCheck, area: 'turnos', titulo: 'Correos automáticos', texto: 'Confirmación de turnos y recuperación de contraseña por email, con enlaces de un solo uso.' },
];

const SEGURIDAD = [
  { icono: KeyRound, texto: 'Contraseñas con hash y sesiones en cookies httpOnly (Better Auth). Sin autenticación casera.' },
  { icono: ShieldCheck, texto: 'Permisos verificados en el servidor en cada operación, por rol y por relación (protección contra IDOR).' },
  { icono: FileCheck, texto: 'Validación de datos con Zod y mensajes de error por campo.' },
  { icono: Database, texto: 'Transacciones y restricciones únicas en PostgreSQL contra turnos duplicados y datos a medias.' },
  { icono: Lock, texto: 'Auditoría de accesos a historias clínicas, sin guardar contenido clínico en el registro.' },
  { icono: TriangleAlert, texto: 'Respuestas que no revelan si un email existe, para no exponer quién es paciente.' },
];

const TECNOLOGIAS = ['React', 'Vite', 'React Router', 'Node.js', 'Express', 'PostgreSQL', 'Prisma', 'Better Auth', 'Zod', 'Nodemailer', 'Lucide'];

function Inicio() {
  const { usuario } = useSesion();
  const [demoHabilitada, setDemoHabilitada] = useState(false);
  const [entrando, setEntrando] = useState(null); // rol que está ingresando
  const [error, setError] = useState('');

  useEffect(() => {
    estadoDemo()
      .then((datos) => setDemoHabilitada(datos.habilitado))
      .catch(() => setDemoHabilitada(false));
  }, []);

  async function entrarComo(rol) {
    setEntrando(rol);
    setError('');
    try {
      await ingresarDemo(rol);
      // Recarga completa: así toda la app lee la sesión nueva desde cero
      window.location.assign('/mi-panel');
    } catch (err) {
      setError(err.message);
      setEntrando(null);
    }
  }

  return (
    <div className="inicio">
      {/* ================= PORTADA ================= */}
      <section className="portada">
        <div className="portada__texto">
          <span className="portada__sello">Proyecto de portfolio · Datos ficticios</span>
          <h1>Turnos, historia clínica y cursos para pacientes, en una sola plataforma.</h1>
          <p className="portada__bajada">
            Una aplicación web full stack para un policonsultorio, pensada para cuatro tipos de usuario y construida con foco en
            la seguridad de los datos de salud.
          </p>
          <div className="portada__acciones">
            {usuario ? (
              <Link to="/mi-panel" className="boton-enlace">
                Ir a mi panel <ArrowRight size={18} aria-hidden="true" />
              </Link>
            ) : (
              <a href="#demo" className="boton-enlace">
                Probar la demo <ArrowRight size={18} aria-hidden="true" />
              </a>
            )}
            {AUTORA.github && (
              <a href={AUTORA.github} target="_blank" rel="noopener noreferrer" className="boton-enlace boton-enlace--secundario">
                <Code size={18} aria-hidden="true" /> Ver el código
              </a>
            )}
          </div>
        </div>

        {/* Vista ilustrativa armada con HTML y CSS (no es una imagen) */}
        <div className="portada__muestra" aria-hidden="true">
          <div className="muestra muestra--turno">
            <span className="muestra__icono muestra__icono--turnos"><CalendarCheck size={18} /></span>
            <div>
              <small>Próximo turno</small>
              <strong>Lun 23 · 10:20 h</strong>
              <span>Traumatología · Dr. Gómez</span>
            </div>
          </div>
          <div className="muestra muestra--curso">
            <span className="muestra__icono muestra__icono--cursos"><GraduationCap size={18} /></span>
            <div>
              <small>Escuela de espalda</small>
              <strong>3 de 5 clases</strong>
              <span className="muestra__barra"><span /></span>
            </div>
          </div>
          <div className="muestra muestra--alerta">
            <span className="muestra__icono muestra__icono--alerta"><TriangleAlert size={18} /></span>
            <div>
              <small>Historia clínica</small>
              <strong>Alergia: penicilina</strong>
              <span>Evolución firmada · auditada</span>
            </div>
          </div>
        </div>
      </section>

      {/* ================= DEMO ================= */}
      <section id="demo" className="seccion">
        <header className="seccion__encabezado">
          <p className="etiqueta-seccion">Probala ahora</p>
          <h2>Entrá con una cuenta de prueba</h2>
          <p>Cada rol ve una aplicación distinta. Todos los datos son ficticios.</p>
        </header>

        {error && <p className="mensaje-error">{error}</p>}

        <div className="roles-demo">
          {ROLES_DEMO.map(({ rol, titulo, persona, icono: Icono, area, puede }) => (
            <article key={rol} className={`tarjeta rol-demo rol-demo--${area}`}>
              <span className="rol-demo__icono" aria-hidden="true"><Icono size={22} /></span>
              <h3>{titulo}</h3>
              <p className="rol-demo__persona">{persona}</p>
              <ul>
                {puede.map((texto) => (
                  <li key={texto}>{texto}</li>
                ))}
              </ul>
              {usuario ? (
                <p className="rol-demo__nota">Cerrá tu sesión para probar otro rol.</p>
              ) : demoHabilitada ? (
                <button type="button" onClick={() => entrarComo(rol)} disabled={entrando !== null}>
                  {entrando === rol ? 'Ingresando…' : `Entrar como ${titulo.toLowerCase()}`}
                </button>
              ) : (
                <p className="rol-demo__nota">Demo no disponible en este momento.</p>
              )}
            </article>
          ))}
        </div>
      </section>

      {/* ================= FUNCIONES ================= */}
      <section className="seccion">
        <header className="seccion__encabezado">
          <p className="etiqueta-seccion">Qué resuelve</p>
          <h2>Funcionalidades</h2>
        </header>
        <div className="funciones">
          {FUNCIONES.map(({ icono: Icono, area, titulo, texto }) => (
            <div key={titulo} className={`funcion funcion--${area}`}>
              <span className="funcion__icono" aria-hidden="true"><Icono size={20} /></span>
              <h3>{titulo}</h3>
              <p>{texto}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ================= SEGURIDAD ================= */}
      <section className="seccion seccion--oscura">
        <header className="seccion__encabezado">
          <p className="etiqueta-seccion">Decisiones técnicas</p>
          <h2>Seguridad desde el diseño</h2>
          <p>Los datos de salud son sensibles. Ocultar un botón no alcanza: cada regla se valida en el servidor.</p>
        </header>
        <ul className="seguridad">
          {SEGURIDAD.map(({ icono: Icono, texto }) => (
            <li key={texto}>
              <Icono size={20} aria-hidden="true" />
              <span>{texto}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* ================= TECNOLOGÍAS ================= */}
      <section className="seccion">
        <header className="seccion__encabezado">
          <p className="etiqueta-seccion">Con qué está hecho</p>
          <h2>Tecnologías</h2>
        </header>
        <ul className="tecnologias">
          {TECNOLOGIAS.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>

      {/* ================= AUTORA ================= */}
      <section className="seccion">
        <div className="tarjeta autora">
          <span className="autora__avatar" aria-hidden="true">{AUTORA.nombre[0]}</span>
          <div>
            <p className="etiqueta-seccion">Quién lo hizo</p>
            <h2>{AUTORA.nombre}</h2>
            <p>{AUTORA.descripcion}</p>
            {(AUTORA.linkedin || AUTORA.github) && (
              <div className="autora__enlaces">
                {AUTORA.linkedin && (
                  <a href={AUTORA.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn ↗</a>
                )}
                {AUTORA.github && (
                  <a href={AUTORA.github} target="_blank" rel="noopener noreferrer">GitHub ↗</a>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ================= PIE ================= */}
      <footer className="pie">
        <p>
          <strong>Aplicación educativa con datos ficticios. No apta para uso clínico.</strong> Antes de cualquier uso real
          requeriría revisión de seguridad, privacidad y normativa (Leyes 25.326 y 26.529).
        </p>
        <EstadoApi />
      </footer>
    </div>
  );
}

export default Inicio;