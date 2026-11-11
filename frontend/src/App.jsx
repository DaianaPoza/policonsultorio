import EstadoApi from './componentes/estadoApi/estadoApi.jsx';

function App() {
  return (
    <main className="contenedor">
      <h1>Policonsultorio (prueba)</h1>
      <p className="aviso">
        Aplicación educativa con datos ficticios. No apta para uso clínico.
      </p>
      <EstadoApi />
    </main>
  );
}

export default App;
