import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { estadoDemo, pedirRecuperacion } from '../../servicios/auth.js';
import './contrasena.css';

function OlvideContrasena() {
  const [email, setEmail] = useState('');
  const [enviado, setEnviado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [sinCorreos, setSinCorreos] = useState(false);

  // En la demo online no hay servidor de correo: lo avisamos antes de que la persona espere un mail
  useEffect(() => {
    estadoDemo()
      .then((demo) => setSinCorreos(demo?.correosHabilitados === false))
      .catch(() => {});
  }, []);

  async function manejarEnvio(e) {
    e.preventDefault();
    setEnviando(true);
    setError('');
    try {
      await pedirRecuperacion(email.trim());
      setEnviado(true);
    } catch (err) {
      // Solo mostramos errores de conexión, de demo o de límite; nunca "ese email no existe"
      if (err.estado === 403) setError(err.message);
      else setError(err.estado === 429 ? 'Demasiados intentos. Esperá unos minutos.' : 'No se pudo enviar el pedido. Probá de nuevo.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="contrasena">
      <h2>Recuperar contraseña</h2>

      {sinCorreos && (
        <p className="aviso" role="note">
          En esta <strong>demo online</strong> no se envían correos, así que el enlace no va a llegar. Para probar la
          plataforma usá los botones de demo de la portada.
        </p>
      )}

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