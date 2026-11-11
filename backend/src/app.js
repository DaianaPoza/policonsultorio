import express from 'express';
import rutasSalud from './rutas/salud.js';

const app = express();

// Permite leer cuerpos JSON en los pedidos (los usaremos en formularios)
app.use(express.json());

// Rutas de la API
app.use('/api/salud', rutasSalud);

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