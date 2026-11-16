import './listaCasillas.css';

// Grupo de casillas para elegir VARIAS opciones (roles, especialidades, responsables).
// opciones: [{ valor, texto }] · seleccionados: [valor, ...] · onCambiar(nuevaLista)
function ListaCasillas({ leyenda, opciones, seleccionados, onCambiar, error }) {
  function alternar(valor) {
    onCambiar(seleccionados.includes(valor) ? seleccionados.filter((v) => v !== valor) : [...seleccionados, valor]);
  }

  return (
    <fieldset className="lista-casillas" aria-invalid={Boolean(error)}>
      <legend>{leyenda}</legend>
      <div className="lista-casillas__opciones">
        {opciones.map((opcion) => {
          const marcada = seleccionados.includes(opcion.valor);
          return (
            <label key={opcion.valor} className={`lista-casillas__opcion ${marcada ? 'lista-casillas__opcion--marcada' : ''}`}>
              <input type="checkbox" checked={marcada} onChange={() => alternar(opcion.valor)} />
              {opcion.texto}
            </label>
          );
        })}
      </div>
      {error && <span className="lista-casillas__error">{error}</span>}
    </fieldset>
  );
}

export default ListaCasillas;