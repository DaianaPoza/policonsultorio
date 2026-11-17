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
import MisCursos from './paginas/misCursos/misCursos.jsx';
import Curso from './paginas/curso/curso.jsx';
import Clase from './paginas/clase/clase.jsx';
import Inscripciones from './paginas/inscripciones/inscripciones.jsx';
import CursosACargo from './paginas/cursosACargo/cursosACargo.jsx';
import EntregasCurso from './paginas/entregasCurso/entregasCurso.jsx';
import Biblioteca from './paginas/biblioteca/biblioteca.jsx';
import Contenido from './paginas/contenido/contenido.jsx';
import MisContenidos from './paginas/misContenidos/misContenidos.jsx';
import EditorContenido from './paginas/editorContenido/editorContenido.jsx';
import GestionCursos from './paginas/gestionCursos/gestionCursos.jsx';
import EditorCurso from './paginas/editorCurso/editorCurso.jsx';
import EditorClase from './paginas/editorClase/editorClase.jsx';
import FichaPaciente from './paginas/fichaPaciente/fichaPaciente.jsx';
import ReprogramarTurno from './paginas/reprogramarTurno/reprogramarTurno.jsx';
import Cuentas from './paginas/cuentas/cuentas.jsx';
import GestionAgenda from './paginas/gestionAgenda/gestionAgenda.jsx';
import OlvideContrasena from './paginas/contrasena/olvideContrasena.jsx';
import RestablecerContrasena from './paginas/contrasena/restablecerContrasena.jsx';
import MiCuenta from './paginas/miCuenta/miCuenta.jsx';







function App() {
  return (
    <>
      <Encabezado />
      <main className="contenedor">
        <Routes>
          {/* Públicas */}
          <Route path="/" element={<Inicio />} />
          <Route path="/ingresar" element={<Ingresar />} />
                    <Route path="/olvide-contrasena" element={<OlvideContrasena />} />
          <Route path="/restablecer" element={<RestablecerContrasena />} />
          <Route path="/biblioteca" element={<Biblioteca />} />
          <Route path="/biblioteca/:id" element={<Contenido />} />

          <Route path="/mi-panel" element={<RutaProtegida><MiPanel /></RutaProtegida>} />
          <Route path="/mi-cuenta" element={<RutaProtegida><MiCuenta /></RutaProtegida>} />
          {/* Paciente */}
          <Route path="/mis-datos" element={<RutaProtegida roles={['paciente']}><MisDatos /></RutaProtegida>} />
          <Route path="/turnos/nuevo" element={<RutaProtegida roles={['paciente']}><SacarTurno /></RutaProtegida>} />
          <Route path="/turnos/mios" element={<RutaProtegida roles={['paciente']}><MisTurnos /></RutaProtegida>} />
          <Route path="/mi-historia" element={<RutaProtegida roles={['paciente']}><MiHistoria /></RutaProtegida>} />
          <Route path="/cursos" element={<RutaProtegida roles={['paciente']}><MisCursos /></RutaProtegida>} />

          {/* Cursos y clases: el SERVIDOR decide según inscripción, pago o asignación */}
          <Route path="/cursos/:cursoId" element={<RutaProtegida><Curso /></RutaProtegida>} />
          <Route path="/clases/:claseId" element={<RutaProtegida><Clase /></RutaProtegida>} />

                   {/* Recepción y admin */}
          <Route path="/pacientes" element={<RutaProtegida roles={['recepcion', 'admin']}><Pacientes /></RutaProtegida>} />
          <Route path="/pacientes/:pacienteId" element={<RutaProtegida roles={['recepcion', 'admin']}><FichaPaciente /></RutaProtegida>} />
          <Route path="/pacientes/:pacienteId/turno-nuevo" element={<RutaProtegida roles={['recepcion', 'admin']}><SacarTurno /></RutaProtegida>} />
          <Route path="/inscripciones" element={<RutaProtegida roles={['recepcion', 'admin']}><Inscripciones /></RutaProtegida>} />

          {/* Reprogramar: el dueño del turno, recepción o admin (el servidor verifica cuál) */}
          <Route
            path="/turnos/:turnoId/reprogramar"
            element={<RutaProtegida roles={['paciente', 'recepcion', 'admin']}><ReprogramarTurno /></RutaProtegida>}
          />

          {/* Personal */}
          <Route
            path="/pacientes/nuevo"
            element={<RutaProtegida roles={['recepcion', 'admin', 'profesional']}><NuevoPaciente /></RutaProtegida>}
          />

          {/* Profesional */}
          <Route path="/agenda" element={<RutaProtegida roles={['profesional']}><MiAgenda /></RutaProtegida>} />
          <Route path="/historias/:pacienteId" element={<RutaProtegida roles={['profesional']}><HistoriaClinica /></RutaProtegida>} />
          <Route path="/cursos-a-cargo" element={<RutaProtegida roles={['profesional']}><CursosACargo /></RutaProtegida>} />
          <Route path="/cursos/:cursoId/entregas" element={<RutaProtegida roles={['profesional']}><EntregasCurso /></RutaProtegida>} />

          {/* Gestión de contenidos: profesional (los suyos) y admin (todos) */}
          <Route path="/contenidos" element={<RutaProtegida roles={['profesional', 'admin']}><MisContenidos /></RutaProtegida>} />
          <Route path="/contenidos/nuevo" element={<RutaProtegida roles={['profesional']}><EditorContenido /></RutaProtegida>} />
          <Route path="/contenidos/:id/editar" element={<RutaProtegida roles={['profesional', 'admin']}><EditorContenido /></RutaProtegida>} />

          {/* Editor de cursos: profesional responsable y admin */}
          <Route path="/gestion-cursos" element={<RutaProtegida roles={['profesional', 'admin']}><GestionCursos /></RutaProtegida>} />
          <Route path="/gestion-cursos/:cursoId" element={<RutaProtegida roles={['profesional', 'admin']}><EditorCurso /></RutaProtegida>} />
          <Route
            path="/gestion-cursos/:cursoId/clases/:claseId"
            element={<RutaProtegida roles={['profesional', 'admin']}><EditorClase /></RutaProtegida>}
          />

          {/* Administración */}
          <Route path="/admin/cuentas" element={<RutaProtegida roles={['admin']}><Cuentas /></RutaProtegida>} />

          <Route path="/disponibilidad" element={<RutaProtegida roles={['profesional', 'admin']}><GestionAgenda /></RutaProtegida>} />

          <Route path="*" element={<p>Página no encontrada.</p>} />
        </Routes>
      </main>
    </>
  );
}

export default App;