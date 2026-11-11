// Configuración de la autenticación. Solo corre en el servidor.
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import prisma from './db.js';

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
  },

  // Desde qué direcciones se aceptan pedidos (protección CSRF)
  trustedOrigins: ['http://localhost:5173'],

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