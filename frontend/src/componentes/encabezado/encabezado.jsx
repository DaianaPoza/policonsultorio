import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router';
import { useSesion } from '../../contexto/sesion/sesionContexto.js';
import { MENU_POR_ROL, NOMBRES_ROL } from '../../utilidades/menu.js';
import './encabezado.css';

function Encabezado() {
  const { usuario, salir, rolActivo, setRolActivo } = useSesion();
  const navegar = useNavigate();
  const [abierto, setAbierto] = useState(false); // menú desplegado en celular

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
    <header className="encabezado">
      <div className="encabezado__interior">
        <div className="encabezado__barra">
          <Link to="/" className="encabezado__marca" onClick={cerrarMenu}>
            Policonsultorio <span>(prueba)</span>
          </Link>

          {usuario ? (
            <button
              type="button"
              className="encabezado__hamburguesa"
              aria-expanded={abierto}
              aria-controls="menu-principal"
              aria-label={abierto ? 'Cerrar menú' : 'Abrir menú'}
              onClick={() => setAbierto(!abierto)}
            >
              {abierto ? '✕' : '☰'}
            </button>
                   ) : (
            <div className="encabezado__visitante">
              <Link to="/biblioteca">Biblioteca</Link>
              <Link to="/ingresar" className="encabezado__ingresar">Ingresar</Link>
            </div>
          )}
        </div>

        {usuario && (
          <nav
            id="menu-principal"
            className={`encabezado__menu ${abierto ? 'encabezado__menu--abierto' : ''}`}
            aria-label="Menú principal"
          >
            {usuario.roles.length > 1 && (
              <div className="encabezado__roles" role="group" aria-label="Ver como">
                <span>Ver como:</span>
                {usuario.roles.map((rol) => (
                  <button
                    key={rol}
                    type="button"
                    className={`encabezado__rol ${rol === rolActivo ? 'encabezado__rol--activo' : ''}`}
                    aria-pressed={rol === rolActivo}
                    onClick={() => elegirRol(rol)}
                  >
                    {NOMBRES_ROL[rol]}
                  </button>
                ))}
              </div>
            )}

            <ul className="encabezado__enlaces">
              <li>
                <NavLink to="/mi-panel" end onClick={cerrarMenu}>Mi panel</NavLink>
              </li>
              {enlaces.map((enlace) => (
                <li key={enlace.a}>
                  <NavLink to={enlace.a} end onClick={cerrarMenu}>{enlace.texto}</NavLink>
                </li>
              ))}
            </ul>

            <div className="encabezado__usuario">
              <span>{usuario.nombre}</span>
              <button type="button" className="encabezado__salir" onClick={manejarSalir}>Salir</button>
            </div>
          </nav>
        )}
      </div>
    </header>
  );
}

export default Encabezado;