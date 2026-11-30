// Envío de correos. Las credenciales salen de las variables de entorno y NUNCA llegan al navegador.
import nodemailer from 'nodemailer';

// Sin servidor de correo configurado (por ejemplo, en la demo online) no intentamos enviar.
export const correoHabilitado = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

const transporte = correoHabilitado
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT),
      secure: false, // el puerto 587 empieza sin cifrar y pasa a TLS (STARTTLS)
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
      // Si el servidor de correo no responde, no dejamos al paciente esperando minutos
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    })
  : null;

export async function enviarCorreo({ para, asunto, texto, html }) {
  // Falla al instante y con un mensaje claro. Quien llama ya maneja la falla
  // (por ejemplo, el turno se guarda igual y queda marcado "correo no enviado").
  if (!transporte) throw new Error('Envío de correos desactivado: no hay servidor SMTP configurado');

  const info = await transporte.sendMail({
    from: process.env.CORREO_REMITENTE,
    to: para,
    subject: asunto,
    text: texto, // versión de texto plano (para lectores que no muestran HTML)
    html,
  });

  // Solo con Ethereal: un enlace para ver el correo en el navegador
  const vistaPrevia = nodemailer.getTestMessageUrl(info);
  if (vistaPrevia) console.log(`📧 Correo de prueba: ${vistaPrevia}`);

  return info;
}