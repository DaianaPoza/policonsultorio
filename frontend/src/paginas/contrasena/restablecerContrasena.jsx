import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { restablecerContrasena } from '../../servicios/auth.js';
import './contrasena.css';

const MINIMO = 8;

// Llega desde el enlace del correo: /restablecer?token=...  (o ?error=INVALID_TOKEN si venció)
function RestablecerContrasena() {
  const [parametros] = useSearchParams();
  const token = parametros.get('token');
  const errorEnEnlace = parametros.get('error');

  const [nueva, setNueva] = useState('');
  const [repetida, setRepetida] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [listo, setListo] = useState(false);
  const [error, setError] = useState('');

  const enlaceInvalido = !token || errorEnEnlace;
  const problema =
    nueva && nueva.length < MINIMO
      ? `Usá al menos ${MINIMO} caracteres.`
      : repetida && nueva !== repetida
        ? 'Las contraseñas no coinciden.'
        : '';

  async function manejarEnvio(e) {
    e.preventDefault();
    setGuardando(true);
    setError('');
    try {
      await restablecerContrasena(token, nueva);
      setListo(true);
    } catch (err) {
      setError(
        err.estado === 400
          ? 'El enlace no es válido, ya se usó o venció. Pedí uno nuevo.'
          : 'No se pudo guardar la contraseña. Probá de nuevo.'
      );
    } finally {
      setGuardando(false);
    }
  }

  if (enlaceInvalido) {
    return (
      <section className="contrasena">
        <h2>Enlace no válido</h2>
        <p className="mensaje-error">El enlace no es válido, ya se usó o venció (dura 1 hora).</p>
        <Link to="/olvide-contrasena">Pedir un enlace nuevo</Link>
      </section>
    );
  }

  if (listo) {
    return (
      <section className="contrasena">
        <h2>Contraseña actualizada</h2>
        <p className="mensaje-ok" role="status">Listo. Por seguridad cerramos todas tus sesiones abiertas.</p>
        <Link to="/ingresar">Ingresar con la contraseña nueva</Link>
      </section>
    );
  }

  return (
    <section className="contrasena">
      <h2>Elegí una contraseña nueva</h2>
      <form className="tarjeta contrasena__formulario" onSubmit={manejarEnvio}>
        <label>
          Contraseña nueva
          <input type="password" value={nueva} onChange={(e) => setNueva(e.target.value)} autoComplete="new-password" />
        </label>
        <label>
          Repetila
          <input type="password" value={repetida} onChange={(e) => setRepetida(e.target.value)} autoComplete="new-password" />
        </label>
        <p className="contrasena__ayuda">Al menos {MINIMO} caracteres. Evitá datos personales como tu DNI o tu fecha de nacimiento.</p>
        {problema && <p className="campo-error">{problema}</p>}
        {error && <p className="mensaje-error" role="alert">{error}</p>}
        <button type="submit" disabled={guardando || !nueva || nueva !== repetida || nueva.length < MINIMO}>
          {guardando ? 'Guardando…' : 'Guardar contraseña'}
        </button>
      </form>
    </section>
  );
}

export default RestablecerContrasena;