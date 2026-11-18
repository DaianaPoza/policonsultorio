import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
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
import rutasAdmin from './rutas/admin.js';
import rutasGestionAgenda from './rutas/gestionAgenda.js';
import rutasDemo from './rutas/demo.js';

const app = express();
const esProduccion = process.env.NODE_ENV === 'production';

// En Render hay un intermediario (proxy) adelante de nuestro servidor.
// Confiamos en él para conocer la IP real del visitante y si llegó por https.
app.set('trust proxy', 1);

// Encabezados de seguridad en TODAS las respuestas.
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        'default-src': ["'self'"],
        'script-src': ["'self'"], // solo nuestro propio código JavaScript
        'style-src': ["'self'", 'https://fonts.googleapis.com'],
        'font-src': ["'self'", 'https://fonts.gstatic.com'],
        'img-src': ["'self'", 'data:'],
        'connect-src': ["'self'"], // fetch solo a nuestra propia API
        'object-src': ["'none'"],
        'frame-ancestors': ["'none'"], // nadie puede meter el sitio dentro de un iframe
        'base-uri': ["'self'"],
        'form-action': ["'self'"],
        // En internet obliga a usar https; en tu compu (http) lo apagamos.
        'upgrade-insecure-requests': esProduccion ? [] : null,
      },
    },
  })
);

// Better Auth atiende todo lo que empiece con /api/auth/.
// Va ANTES de express.json() porque lee el cuerpo del pedido por su cuenta.
app.all('/api/auth/{*resto}', toNodeHandler(auth));

app.use(express.json());

// ===== Rutas de la API =====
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

// Una ruta /api que no existe responde JSON 404 (nunca la página de React).
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

// ===== Pantallas (frontend compilado) =====
// Solo si existe frontend/dist. En desarrollo las sirve Vite, así que esto no molesta.
const carpetaFrontend = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../frontend/dist'
);

if (fs.existsSync(path.join(carpetaFrontend, 'index.html'))) {
  // Archivos con "huella" en el nombre (index-a1b2c3.js): se pueden guardar un año.
  app.use(
    '/assets',
    express.static(path.join(carpetaFrontend, 'assets'), {
      immutable: true,
      maxAge: '1y',
      fallthrough: false, // si no existe, 404 (no la página de React)
    })
  );
  // Otros archivos públicos (favicon, etc.)
  app.use(express.static(carpetaFrontend, { index: false, maxAge: '1h' }));

  // Cualquier otra dirección (/mi-panel, /turnos/...) la resuelve React Router.
  app.get('/{*ruta}', (req, res) => {
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(carpetaFrontend, 'index.html'));
  });
}

// Si ninguna ruta coincidió: 404
app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

// Manejador de errores: nunca mostramos detalles internos al usuario
app.use((err, req, res, next) => {
  const estado = err.status || err.statusCode || 500;
  if (estado >= 500) console.error(err);
  const mensajes = { 400: 'Pedido inválido', 404: 'No encontrado', 413: 'El pedido es demasiado grande' };
  res.status(estado).json({ error: mensajes[estado] || 'Error interno del servidor' });
});

export default app;