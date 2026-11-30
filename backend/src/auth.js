// Configuración de la autenticación. Solo corre en el servidor.
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { createAuthMiddleware, APIError, getSessionFromCtx } from 'better-auth/api';
import prisma from './db.js';
import { enviarCorreoRecuperacion } from './servicios/correosCuenta.js';
import { esCuentaProtegida, MENSAJE_CUENTA_DEMO } from './servicios/demo.js';

// Rutas de Better Auth que modifican la cuenta de quien tiene la sesión abierta
const RUTAS_QUE_MODIFICAN_LA_CUENTA = ['/change-password', '/change-email', '/update-user', '/delete-user'];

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

  // ----- Protección de la demo (Etapa 16C) -----
  // Se ejecuta ANTES de cada ruta de Better Auth. Si la cuenta está protegida, corta con 403.
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      // 1) Pedir recuperación de contraseña: el email viene en el cuerpo del pedido
      if (ctx.path === '/request-password-reset' || ctx.path === '/forget-password') {
        if (esCuentaProtegida(ctx.body?.email)) throw new APIError('FORBIDDEN', { message: MENSAJE_CUENTA_DEMO });
        return;
      }

      // 2) Cambiar contraseña, email o datos: la cuenta es la de la sesión abierta
      if (RUTAS_QUE_MODIFICAN_LA_CUENTA.includes(ctx.path)) {
        const sesion = await getSessionFromCtx(ctx);
        if (sesion && esCuentaProtegida(sesion.user.email)) {
          throw new APIError('FORBIDDEN', { message: MENSAJE_CUENTA_DEMO });
        }
      }
    }),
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