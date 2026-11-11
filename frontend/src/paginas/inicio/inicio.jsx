import EstadoApi from '../../componentes/estadoApi/estadoApi.jsx';

function Inicio() {
  return (
    <section>
      <h1>Policonsultorio (prueba)</h1>
      <p className="aviso">
        Aplicación educativa con datos ficticios. No apta para uso clínico.
      </p>
      <EstadoApi />
    </section>
  );
}

export default Inicio;