import { useEffect, useState } from 'react';
import { useSesion } from '../../contexto/sesion/sesionContexto.js';
import { cambiarContrasena, estadoDemo } from '../../servicios/auth.js';
import { NOMBRES_ROL } from '../../utilidades/menu.js';
import '../contrasena/contrasena.css';

const MINIMO = 8;

function MiCuenta() {
  const { usuario } = useSesion();
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [repetida, setRepetida] = useState('');
  const [cerrarOtras, setCerrarOtras] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [esCuentaDemo, setEsCuentaDemo] = useState(false);

  // Solo para mostrar el aviso. Quien realmente lo impide es el servidor.
  useEffect(() => {
    estadoDemo()
      .then((demo) => setEsCuentaDemo(Boolean(demo?.cuentasProtegidas?.includes(usuario.email))))
      .catch(() => {});
  }, [usuario.email]);

  const problema =
    nueva && nueva.length < MINIMO
      ? `Usá al menos ${MINIMO} caracteres.`
      : repetida && nueva !== repetida
        ? 'Las contraseñas no coinciden.'
        : nueva && nueva === actual
          ? 'La nueva tiene que ser distinta de la actual.'
          : '';
  const puedeGuardar = actual && nueva.length >= MINIMO && nueva === repetida && nueva !== actual;

  async function manejarEnvio(e) {
    e.preventDefault();
    setGuardando(true);
    setMensaje('');
    setError('');
    try {
      await cambiarContrasena(actual, nueva, cerrarOtras);
      setActual('');
      setNueva('');
      setRepetida('');
      setMensaje(cerrarOtras ? 'Contraseña cambiada. Cerramos tus sesiones en otros dispositivos.' : 'Contraseña cambiada.');
    } catch (err) {
      if (err.estado === 403) setError(err.message);
      else setError(err.estado === 400 || err.estado === 401 ? 'La contraseña actual no es correcta.' : 'No se pudo cambiar la contraseña.');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <section className="contrasena">
      <h2>Mi cuenta</h2>

      <div className="tarjeta contrasena__datos">
        <p><strong>{usuario.nombre}</strong></p>
        <p>{usuario.email}</p>
        <p>Roles: {usuario.roles.map((r) => NOMBRES_ROL[r]).join(', ')}</p>
      </div>

      {esCuentaDemo && (
        <p className="aviso" role="note">
          Estás usando una <strong>cuenta de demostración</strong>. Su contraseña no se puede cambiar, así la demo sigue
          funcionando para todas las personas que la visitan.
        </p>
      )}

      <form className="tarjeta contrasena__formulario" onSubmit={manejarEnvio}>
        <h3>Cambiar contraseña</h3>
        <fieldset disabled={esCuentaDemo} style={{ border: 0, padding: 0, margin: 0, display: 'contents' }}>
          <label>
            Contraseña actual
            <input type="password" value={actual} onChange={(e) => setActual(e.target.value)} autoComplete="current-password" />
          </label>
          <label>
            Contraseña nueva
            <input type="password" value={nueva} onChange={(e) => setNueva(e.target.value)} autoComplete="new-password" />
          </label>
          <label>
            Repetila
            <input type="password" value={repetida} onChange={(e) => setRepetida(e.target.value)} autoComplete="new-password" />
          </label>
          <label className="contrasena__casilla">
            <input type="checkbox" checked={cerrarOtras} onChange={(e) => setCerrarOtras(e.target.checked)} />
            Cerrar mis sesiones en otros dispositivos
          </label>
          {problema && <p className="campo-error">{problema}</p>}
          <div aria-live="polite">
            {mensaje && <p className="mensaje-ok">{mensaje}</p>}
            {error && <p className="mensaje-error">{error}</p>}
          </div>
          <button type="submit" disabled={guardando || !puedeGuardar}>
            {guardando ? 'Guardando…' : 'Cambiar contraseña'}
          </button>
        </fieldset>
      </form>
    </section>
  );
}

export default MiCuenta;