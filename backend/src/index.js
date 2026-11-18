import './verificarEntorno.js'; // tiene que ser el PRIMER import
import app from './app.js';

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Servidor escuchando en el puerto ${PORT} (modo: ${process.env.NODE_ENV || 'desarrollo'})`);
});