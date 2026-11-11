// Correo de confirmación de turno. Esta función NUNCA lanza errores:
// si el envío falla, lo registra y devuelve "fallido". El turno no se toca.
import prisma from '../db.js';
import { enviarCorreo } from './correo.js';
import { ZONA_HORARIA } from './horarios.js';

// Evita que un nombre como "<script>…" se interprete como HTML dentro del correo
function escaparHtml(texto) {
  return String(texto)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatearFechaHora(instante) {
  return instante.toLocaleString('es-AR', {
    timeZone: ZONA_HORARIA,
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export async function enviarConfirmacionTurno(turnoId) {
  const turno = await prisma.turno.findUnique({
    where: { id: turnoId },
    select: {
      inicio: true,
      especialidad: { select: { nombre: true } },
      profesional: { select: { usuario: { select: { nombre: true } } } },
      paciente: { select: { usuario: { select: { nombre: true, email: true } } } },
    },
  });

  const paciente = turno.paciente.usuario;
  const cuando = formatearFechaHora(turno.inicio);
  const profesional = turno.profesional.usuario.nombre;
  const especialidad = turno.especialidad.nombre;

  try {
    await enviarCorreo({
      para: paciente.email,
      asunto: 'Confirmación de turno — Policonsultorio (prueba)',
      texto:
        `Hola ${paciente.nombre}:\n\n` +
        `Tu turno quedó reservado.\n` +
        `Fecha y hora: ${cuando} h\n` +
        `Profesional: ${profesional}\n` +
        `Especialidad: ${especialidad}\n\n` +
        `Si no podés asistir, cancelalo desde "Mis turnos".\n\n` +
        `Mensaje de una aplicación educativa con datos ficticios.`,
      html: `
        <p>Hola ${escaparHtml(paciente.nombre)}:</p>
        <p>Tu turno quedó <strong>reservado</strong>.</p>
        <ul>
          <li><strong>Fecha y hora:</strong> ${escaparHtml(cuando)} h</li>
          <li><strong>Profesional:</strong> ${escaparHtml(profesional)}</li>
          <li><strong>Especialidad:</strong> ${escaparHtml(especialidad)}</li>
        </ul>
        <p>Si no podés asistir, cancelalo desde "Mis turnos".</p>
        <p style="color:#888;font-size:12px">Mensaje de una aplicación educativa con datos ficticios.</p>
      `,
    });

    await prisma.turno.update({
      where: { id: turnoId },
      data: { emailEstado: 'enviado', emailError: null },
    });
    return 'enviado';
  } catch (error) {
    // El detalle técnico queda en el servidor; al paciente solo le decimos que no se pudo
    console.error(`No se pudo enviar el correo del turno ${turnoId}:`, error.message);
    await prisma.turno.update({
      where: { id: turnoId },
      data: { emailEstado: 'fallido', emailError: error.message.slice(0, 500) },
    });
    return 'fallido';
  }
}