import './bloqueFecha.css';

const ZONA = 'America/Argentina/Buenos_Aires';

// Fecha en formato "hoja de calendario":  LUN / 23 / NOV
function BloqueFecha({ instante }) {
  const fecha = new Date(instante);
  const parte = (opciones) => fecha.toLocaleDateString('es-AR', { ...opciones, timeZone: ZONA }).replace('.', '');
  return (
    <div className="bloque-fecha" aria-hidden="true">
      <span>{parte({ weekday: 'short' })}</span>
      <strong>{parte({ day: 'numeric' })}</strong>
      <span>{parte({ month: 'short' })}</span>
    </div>
  );
}

export default BloqueFecha;