// Correos relacionados con la cuenta (recuperar contraseña).
import { enviarCorreo } from './correo.js';

// Escapamos el nombre por si tuviera caracteres especiales (< > &): nunca insertar texto crudo en HTML
const escapar = (texto) =>
  String(texto).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export async function enviarCorreoRecuperacion({ para, nombre, url }) {
  await enviarCorreo({
    para,
    asunto: 'Restablecer tu contraseña – Policonsultorio (prueba)',
    texto:
      `Hola ${nombre}:\n\n` +
      `Recibimos un pedido para restablecer tu contraseña. Abrí este enlace (vale 1 hora y se usa una sola vez):\n${url}\n\n` +
      'Si no fuiste vos, ignorá este correo: tu contraseña sigue siendo la misma.',
    html: `
      <p>Hola ${escapar(nombre)}:</p>
      <p>Recibimos un pedido para restablecer tu contraseña.</p>
      <p><a href="${url}">Elegir una contraseña nueva</a></p>
      <p>El enlace vale <strong>1 hora</strong> y se puede usar <strong>una sola vez</strong>.</p>
      <p>Si no fuiste vos, ignorá este correo: tu contraseña sigue siendo la misma.</p>
    `,
  });
}