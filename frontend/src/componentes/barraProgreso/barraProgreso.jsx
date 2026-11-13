import './barraProgreso.css';

function BarraProgreso({ completadas, total }) {
  const porcentaje = total === 0 ? 0 : Math.round((completadas / total) * 100);
  return (
    <div
      className="barra-progreso"
      role="progressbar"
      aria-valuenow={porcentaje}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label="Avance del curso"
    >
      <div className="barra-progreso__relleno" style={{ width: `${porcentaje}%` }} />
      <span className="barra-progreso__texto">
        {completadas} de {total} clases ({porcentaje}%)
      </span>
    </div>
  );
}

export default BarraProgreso;