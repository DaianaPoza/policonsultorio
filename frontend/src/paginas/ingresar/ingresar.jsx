import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { Plus } from 'lucide-react';
import { useSesion } from '../../contexto/sesion/sesionContexto.js';
import './ingresar.css';

function Ingresar() {
  const { usuario, ingresar } = useSesion();
  const ubicacion = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  // Si ya hay sesión, lo llevamos a donde quería ir (o a Mi panel)
  const destino = ubicacion.state?.desde || '/mi-panel';
  if (usuario) return <Navigate to={destino} replace />;

  async function manejarEnvio(evento) {
    evento.preventDefault(); // evita que el formulario recargue la página
    setError('');
    setEnviando(true);
    try {
      await ingresar(email, password);
      // Al cambiar "usuario", este componente se vuelve a dibujar y el <Navigate> redirige
    } catch (err) {
      setError(err.estado === 401 ? 'Email o contraseña incorrectos.' : err.message);
      setEnviando(false);
    }
  }

  return (
    <section className="ingresar">
      <div className="tarjeta ingresar__tarjeta">
        <div className="ingresar__logo" aria-hidden="true">
          <Plus size={22} strokeWidth={2.75} />
        </div>
        <h1>Ingresá a tu cuenta</h1>
        <p className="ingresar__subtitulo">Turnos, cursos y tu historia clínica en un solo lugar.</p>

        <form className="ingresar__formulario" onSubmit={manejarEnvio}>
          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
              placeholder="nombre@ejemplo.com"
              required
            />
          </label>
          <label>
            <span className="ingresar__etiqueta">
              Contraseña
              <Link to="/olvide-contrasena">¿La olvidaste?</Link>
            </span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </label>

          {error && <p className="mensaje-error" role="alert">{error}</p>}

          <button type="submit" disabled={enviando}>
            {enviando ? 'Ingresando…' : 'Ingresar'}
          </button>
        </form>
      </div>
      <p className="ingresar__ayuda">¿No tenés cuenta? Solicitala en recepción.</p>
            <p className="ingresar__ayuda">
        <a href="/#demo">¿Solo querés probarla? Entrá con una cuenta de demo</a>
      </p>
    </section>
  );
}

export default Ingresar;