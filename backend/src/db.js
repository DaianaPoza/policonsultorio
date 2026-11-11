// Una única conexión a la base de datos para toda la aplicación.
// Todos los archivos que necesiten la base importan este objeto.
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export default prisma;