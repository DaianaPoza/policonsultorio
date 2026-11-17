import express from 'express';
import { toNodeHandler } from 'better-auth/node';
import { auth } from './auth.js';
import rutasSalud from './rutas/salud.js';
import rutasYo from './rutas/yo.js';
import rutasPacientes from './rutas/pacientes.js';
import rutasEspecialidades from './rutas/especialidades.js';
import rutasProfesionales from './rutas/profesionales.js';
import rutasTurnos from './rutas/turnos.js';
import rutasAgenda from './rutas/agenda.js';
import rutasHistorias from './rutas/historias.js';
import rutasAuditoria from './rutas/auditoria.js';
import rutasCursos from './rutas/cursos.js';
import rutasBiblioteca from './rutas/biblioteca.js';
import rutasEditorCursos from './rutas/editorCursos.js';
import rutasGestionAgenda from './rutas/gestionAgenda.js';
import rutasDemo from './rutas/demo.js';

const app = express();

// Better Auth atiende todo lo que empiece con /api/auth/
// (sign-in, sign-up, sign-out...). Va ANTES de express.json()
// porque Better Auth lee el cuerpo del pedido por su cuenta.
app.all('/api/auth/{*resto}', toNodeHandler(auth));

app.use(express.json());

// Rutas de la API
app.use('/api/salud', rutasSalud);
app.use('/api/yo', rutasYo);
app.use('/api/pacientes', rutasPacientes);
app.use('/api/especialidades', rutasEspecialidades);
app.use('/api/profesionales', rutasProfesionales);
app.use('/api/turnos', rutasTurnos);
app.use('/api/agenda', rutasAgenda);
app.use('/api/historias', rutasHistorias);
app.use('/api/auditoria', rutasAuditoria);
app.use('/api/cursos', rutasCursos);
app.use('/api/biblioteca', rutasBiblioteca);
app.use('/api/editor-cursos', rutasEditorCursos);
app.use('/api/admin', rutasAdmin);
app.use('/api/gestion-agenda', rutasGestionAgenda);
app.use('/api/demo', rutasDemo);


import rutasAdmin from './rutas/admin.js';

// Si ninguna ruta coincidió: 404
app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

// Manejador de errores: nunca mostramos detalles internos al usuario
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor' });
});

export default app;