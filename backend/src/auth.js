// Configuración de la autenticación. Solo corre en el servidor.
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import prisma from './db.js';
import { enviarCorreoRecuperacion } from './servicios/correosCuenta.js';

export const auth = betterAuth({
  // Dónde guarda usuarios, sesiones y cuentas
  database: prismaAdapter(prisma, { provider: 'postgresql' }),

  // Ingreso con email y contraseña.
  // disableSignUp: nadie puede crearse una cuenta desde la web.
  // Las cuentas de pacientes las crea el personal (Etapa 3).
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,

    // ----- Recuperar contraseña (Etapa 14C) -----
    // Better Auth genera el token, lo guarda en "verificaciones", controla el vencimiento
    // y lo borra al usarlo. Nosotros solo decimos CÓMO enviar el correo.
    resetPasswordTokenExpiresIn: 60 * 60, // 1 hora (en segundos)
    revokeSessionsOnPasswordReset: true, // al restablecer, se cierran todas las sesiones abiertas
    sendResetPassword: async ({ user, url }) => {
      // SIN await: la respuesta tarda lo mismo exista o no el email.
      // Si esperáramos el envío, alguien podría medir el tiempo y averiguar qué emails tienen cuenta.
      enviarCorreoRecuperacion({ para: user.email, nombre: user.name ?? '', url }).catch((error) =>
        console.error('No se pudo enviar el correo de recuperación:', error.message)
      );
    },
  },

  // Desde qué direcciones se aceptan pedidos (protección CSRF)
   trustedOrigins: [process.env.BETTER_AUTH_URL],

  // Nuestro modelo se llama "usuario" y sus campos están en español
  user: {
    modelName: 'usuario',
    fields: {
      name: 'nombre',
      emailVerified: 'emailVerificado',
      image: 'imagen',
      createdAt: 'creadoEn',
      updatedAt: 'actualizadoEn',
    },
  },
  session: { modelName: 'sesion' },
  account: { modelName: 'cuenta' },
  verification: { modelName: 'verificacion' },
});