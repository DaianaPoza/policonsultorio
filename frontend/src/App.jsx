import { Routes, Route } from 'react-router';
import Encabezado from './componentes/encabezado/encabezado.jsx';
import RutaProtegida from './componentes/rutaProtegida/rutaProtegida.jsx';
import Inicio from './paginas/inicio/inicio.jsx';
import Ingresar from './paginas/ingresar/ingresar.jsx';
import MiPanel from './paginas/miPanel/miPanel.jsx';
import MisDatos from './paginas/misDatos/misDatos.jsx';
import Pacientes from './paginas/pacientes/pacientes.jsx';
import NuevoPaciente from './paginas/nuevoPaciente/nuevoPaciente.jsx';
import SacarTurno from './paginas/sacarTurno/sacarTurno.jsx';
import MisTurnos from './paginas/misTurnos/misTurnos.jsx';
import MiAgenda from './paginas/miAgenda/miAgenda.jsx';
import HistoriaClinica from './paginas/historiaClinica/historiaClinica.jsx';
import MiHistoria from './paginas/miHistoria/miHistoria.jsx';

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
            element={<RutaProtegida><MiPanel /></RutaProtegida>}
          />
          <Route
            path="/mis-datos"
            element={<RutaProtegida roles={['paciente']}><MisDatos /></RutaProtegida>}
          />
          <Route
            path="/pacientes"
            element={<RutaProtegida roles={['recepcion', 'admin']}><Pacientes /></RutaProtegida>}
          />
          <Route
            path="/pacientes/nuevo"
            element={
              <RutaProtegida roles={['recepcion', 'admin', 'profesional']}>
                <NuevoPaciente />
              </RutaProtegida>
            }
          />
          <Route
            path="/turnos/nuevo"
            element={<RutaProtegida roles={['paciente']}><SacarTurno /></RutaProtegida>}
          />

          <Route
            path="/turnos/mios"
            element={<RutaProtegida roles={['paciente']}><MisTurnos /></RutaProtegida>}
          />


          <Route
            path="/agenda"
            element={<RutaProtegida roles={['profesional']}><MiAgenda /></RutaProtegida>}
          />

          <Route
            path="/historias/:pacienteId"
            element={<RutaProtegida roles={['profesional']}><HistoriaClinica /></RutaProtegida>}
          />
          <Route
            path="/mi-historia"
            element={<RutaProtegida roles={['paciente']}><MiHistoria /></RutaProtegida>}
          />




          <Route path="*" element={<p>Página no encontrada.</p>} />
        </Routes>
      </main>
    </>
  );
}

export default App;