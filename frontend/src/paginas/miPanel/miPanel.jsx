import { useSesion } from '../../contexto/sesion/sesionContexto.js';
import './miPanel.css';

function MiPanel() {
  const { usuario } = useSesion();

  return (
    <section className="mi-panel">
      <h2>Hola, {usuario.nombre}</h2>
      <p>Email: {usuario.email}</p>
      <p>Tus roles:</p>
      <ul className="mi-panel__roles">
        {usuario.roles.map((rol) => (
          <li key={rol}>{rol}</li>
        ))}
      </ul>
      <p className="mi-panel__nota">
        Más adelante, cada rol tendrá aquí sus propias secciones.
      </p>
    </section>
  );
}

export default MiPanel;