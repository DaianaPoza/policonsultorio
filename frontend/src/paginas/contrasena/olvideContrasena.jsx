import { useState } from 'react';
import { Link } from 'react-router';
import { pedirRecuperacion } from '../../servicios/auth.js';
import './contrasena.css';

function OlvideContrasena() {
  const [email, setEmail] = useState('');
  const [enviado, setEnviado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  async function manejarEnvio(e) {
    e.preventDefault();
    setEnviando(true);
    setError('');
    try {
      await pedirRecuperacion(email.trim());
      setEnviado(true);
    } catch (err) {
      // Solo mostramos errores de conexión o de formato; nunca "ese email no existe"
      setError(err.estado === 429 ? 'Demasiados intentos. Esperá unos minutos.' : 'No se pudo enviar el pedido. Probá de nuevo.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="contrasena">
      <h2>Recuperar contraseña</h2>

      {enviado ? (
        <div className="mensaje-ok" role="status">
          <p>
            Si <strong>{email}</strong> está registrado, te enviamos un correo con un enlace para elegir una contraseña nueva.
          </p>
          <p>El enlace vale 1 hora. Revisá también la carpeta de spam.</p>
        </div>
      ) : (
        <form className="tarjeta contrasena__formulario" onSubmit={manejarEnvio}>
          <p className="contrasena__ayuda">Escribí el email con el que ingresás. Te vamos a enviar un enlace.</p>
          <label>
            Email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
          </label>
          {error && <p className="mensaje-error" role="alert">{error}</p>}
          <button type="submit" disabled={enviando || !email.trim()}>
            {enviando ? 'Enviando…' : 'Enviar enlace'}
          </button>
        </form>
      )}

      <Link to="/ingresar">← Volver a ingresar</Link>
    </section>
  );
}

export default OlvideContrasena;