import { Routes, Route } from 'react-router';
import Encabezado from './componentes/encabezado/encabezado.jsx';
import RutaProtegida from './componentes/rutaProtegida/rutaProtegida.jsx';
import Inicio from './paginas/inicio/inicio.jsx';
import Ingresar from './paginas/ingresar/ingresar.jsx';
import MiPanel from './paginas/miPanel/miPanel.jsx';

function App() {
  return (
    <>
      <Encabezado />
      <main className="contenedor">
        <Routes>
          <Route path="/" element={<Inicio />} />
          <Route path="/ingresar" element={<Ingresar />} />
          <Route
            path="/mi-panel"
            element={
              <RutaProtegida>
                <MiPanel />
              </RutaProtegida>
            }
          />
          <Route path="*" element={<p>Página no encontrada.</p>} />
        </Routes>
      </main>
    </>
  );
}

export default App;
