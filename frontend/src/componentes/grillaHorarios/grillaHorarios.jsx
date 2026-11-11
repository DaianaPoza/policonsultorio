import './grillaHorarios.css';

// Muestra los horarios como botones. No sabe de dónde vienen ni qué se hace con la elección:
// recibe todo por props. Así se puede reutilizar en otras pantallas.
function GrillaHorarios({ horarios, elegido, onElegir }) {
  return (
    <div className="grilla-horarios">
      {horarios.map((horario) => {
        const estaElegido = elegido?.inicio === horario.inicio;
        return (
          <button
            key={horario.inicio}
            type="button"
            className={`grilla-horarios__boton ${estaElegido ? 'grilla-horarios__boton--elegido' : ''}`}
            aria-pressed={estaElegido}
            onClick={() => onElegir(horario)}
          >
            {horario.hora}
          </button>
        );
      })}
    </div>
  );
}

export default GrillaHorarios;