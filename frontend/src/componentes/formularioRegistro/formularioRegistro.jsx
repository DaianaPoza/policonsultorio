import { useState } from 'react';
import './formularioRegistro.css';

// La API devuelve null en campos vacíos; el formulario necesita textos
function aValoresFormulario(registro = {}) {
  return {
    motivo: registro.motivo ?? '',
    antecedentes: registro.antecedentes ?? '',
    evolucion: registro.evolucion ?? '',
    indicaciones: registro.indicaciones ?? '',
  };
}

function FormularioRegistro({ titulo, registroInicial, textoBoton, onGuardar, onCancelar }) {
  const [valores, setValores] = useState(() => aValoresFormulario(registroInicial));
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [guardando, setGuardando] = useState(false);

  function manejarCambio(evento) {
    setValores({ ...valores, [evento.target.name]: evento.target.value });
  }

  async function manejarEnvio(evento) {
    evento.preventDefault();
    setErrores({});
    setErrorGeneral('');
    setGuardando(true);
    try {
      await onGuardar(valores); // si sale bien, la página cierra el formulario
    } catch (error) {
      if (error.estado === 400 && error.detalles) {
        const porCampo = {};
        for (const d of error.detalles) porCampo[d.campo] = d.mensaje;
        setErrores(porCampo);
      } else {
        setErrorGeneral(error.message);
      }
      setGuardando(false);
    }
  }

  return (
    <form className="formulario-registro" onSubmit={manejarEnvio} noValidate>
      <h4>{titulo}</h4>
      {errorGeneral && <p className="formulario-registro__error" role="alert">{errorGeneral}</p>}

      <label>
        Motivo de consulta *
        <input name="motivo" value={valores.motivo} onChange={manejarCambio} aria-invalid={Boolean(errores.motivo)} />
        {errores.motivo && <span className="formulario-registro__error">{errores.motivo}</span>}
      </label>

      <label>
        Antecedentes relevantes
        <textarea name="antecedentes" rows={2} value={valores.antecedentes} onChange={manejarCambio} />
      </label>

      <label>
        Evolución *
        <textarea name="evolucion" rows={5} value={valores.evolucion} onChange={manejarCambio} aria-invalid={Boolean(errores.evolucion)} />
        {errores.evolucion && <span className="formulario-registro__error">{errores.evolucion}</span>}
      </label>

      <label>
        Indicaciones (las verá el paciente)
        <textarea name="indicaciones" rows={3} value={valores.indicaciones} onChange={manejarCambio} />
      </label>

      <div className="formulario-registro__acciones">
        <button type="submit" disabled={guardando}>{guardando ? 'Guardando…' : textoBoton}</button>
        <button type="button" className="formulario-registro__cancelar" onClick={onCancelar} disabled={guardando}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

export default FormularioRegistro;