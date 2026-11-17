import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router';
import { House, LogOut, Menu, Plus, X } from 'lucide-react';
import { useSesion } from '../../contexto/sesion/sesionContexto.js';
import { MENU_POR_ROL, NOMBRES_ROL } from '../../utilidades/menu.js';
import './encabezado.css';

// "Dra. Carla Pérez" → "CP"
function iniciales(nombre) {
  return nombre
    .replace(/^(Dr|Dra|Lic)\.\s*/i, '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0])
    .join('')
    .toUpperCase();
}

function Encabezado() {
  const { usuario, salir, rolActivo, setRolActivo } = useSesion();
  const navegar = useNavigate();
  const [abierto, setAbierto] = useState(false); // menú lateral desplegado (celular)

  // Escape cierra el menú en celular
  useEffect(() => {
    if (!abierto) return;
    const alPresionar = (e) => e.key === 'Escape' && setAbierto(false);
    document.addEventListener('keydown', alPresionar);
    return () => document.removeEventListener('keydown', alPresionar);
  }, [abierto]);

  function cerrarMenu() {
    setAbierto(false);
  }

  function elegirRol(rol) {
    setRolActivo(rol);
    cerrarMenu();
    navegar('/mi-panel');
  }

  async function manejarSalir() {
    cerrarMenu();
    await salir();
    navegar('/ingresar');
  }

  const enlaces = rolActivo ? MENU_POR_ROL[rolActivo] : [];

  return (
    <>
      {/* ---------- Barra superior ---------- */}
      <header className="encabezado">
        <div className="encabezado__interior">
          {usuario && (
            <button
              type="button"
              className="encabezado__hamburguesa"
              aria-expanded={abierto}
              aria-controls="menu-principal"
              aria-label={abierto ? 'Cerrar menú' : 'Abrir menú'}
              onClick={() => setAbierto(!abierto)}
            >
              {abierto ? <X size={22} /> : <Menu size={22} />}
            </button>
          )}

          <Link to="/" className="marca" onClick={cerrarMenu}>
            <span className="marca__logo" aria-hidden="true">
              <Plus size={18} strokeWidth={2.75} />
            </span>
            <span className="marca__nombre">Policonsultorio</span>
            <span className="marca__demo">demo</span>
          </Link>

          {usuario ? (
            <div className="encabezado__usuario">
              <span className="encabezado__avatar" aria-hidden="true">{iniciales(usuario.nombre)}</span>
              <span className="encabezado__nombre">
                {usuario.nombre}
                <small>{NOMBRES_ROL[rolActivo]}</small>
              </span>
              <button type="button" className="encabezado__salir" onClick={manejarSalir}>
                <LogOut size={18} aria-hidden="true" />
                <span>Salir</span>
              </button>
            </div>
          ) : (
            <nav className="encabezado__visitante" aria-label="Menú">
              <NavLink to="/biblioteca">Biblioteca</NavLink>
              <Link to="/ingresar" className="encabezado__ingresar">Ingresar</Link>
            </nav>
          )}
        </div>
      </header>

      {/* ---------- Menú lateral (solo con sesión) ---------- */}
      {usuario && (
        <>
          <div
            className={`lateral__fondo ${abierto ? 'lateral__fondo--visible' : ''}`}
            onClick={cerrarMenu}
            aria-hidden="true"
          />
          <aside id="menu-principal" className={`lateral ${abierto ? 'lateral--abierto' : ''}`} aria-label="Menú principal">
            {usuario.roles.length > 1 && (
              <label className="lateral__roles">
                Ver como
                <select value={rolActivo} onChange={(e) => elegirRol(e.target.value)}>
                  {usuario.roles.map((rol) => (
                    <option key={rol} value={rol}>{NOMBRES_ROL[rol]}</option>
                  ))}
                </select>
              </label>
            )}

            <nav>
              <ul className="lateral__enlaces">
                <li>
                  <NavLink to="/mi-panel" end onClick={cerrarMenu} className="lateral__enlace lateral__enlace--inicio">
                    <House size={18} aria-hidden="true" />
                    Inicio
                  </NavLink>
                </li>
                {enlaces.map((enlace) => {
                  const Icono = enlace.icono;
                  return (
                    <li key={enlace.a}>
                      <NavLink to={enlace.a} end onClick={cerrarMenu} className={`lateral__enlace lateral__enlace--${enlace.area}`}>
                        <Icono size={18} aria-hidden="true" />
                        {enlace.texto}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </nav>

            <p className="lateral__pie">Datos ficticios · No apto para uso clínico</p>
          </aside>
        </>
      )}
    </>
  );
}

export default Encabezado;