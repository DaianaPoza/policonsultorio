// Se ejecuta ANTES que todo lo demás.
// Si falta configuración importante, el servidor no arranca:
// es mejor un error claro que un sitio roto a medias.

const obligatorias = ['DATABASE_URL', 'BETTER_AUTH_SECRET', 'BETTER_AUTH_URL'];
const faltan = obligatorias.filter((nombre) => !process.env[nombre]);

if (faltan.length > 0) {
  console.error(`No se puede arrancar: faltan variables de entorno: ${faltan.join(', ')}`);
  process.exit(1);
}

if (process.env.NODE_ENV === 'production') {
  if (process.env.BETTER_AUTH_SECRET.length < 32) {
    console.error('No se puede arrancar: BETTER_AUTH_SECRET es demasiado corto (mínimo 32 caracteres).');
    process.exit(1);
  }
  if (!process.env.BETTER_AUTH_URL.startsWith('https://')) {
    console.warn('Aviso: BETTER_AUTH_URL no usa https. Está bien para probar en tu computadora, no en internet.');
  }
}