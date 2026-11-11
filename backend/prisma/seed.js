// Carga datos FICTICIOS para desarrollo. Se puede ejecutar varias veces sin duplicar.
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const roles = [
  { nombre: 'paciente', descripcion: 'Reserva turnos, consulta sus datos y realiza cursos' },
  { nombre: 'profesional', descripcion: 'Atiende pacientes, registra consultas y dicta cursos' },
  { nombre: 'recepcion', descripcion: 'Gestiona turnos, agendas e inscripciones' },
  { nombre: 'admin', descripcion: 'Gestiona cuentas, roles y configuración' },
];

const usuarios = [
  { nombre: 'Ana Martínez', email: 'ana@policonsultorio.test', roles: ['paciente'] },
  { nombre: 'Luis Fernández', email: 'luis@policonsultorio.test', roles: ['paciente'] },
  { nombre: 'Dr. Bruno Gómez', email: 'bruno@policonsultorio.test', roles: ['profesional'] },
  { nombre: 'Dra. Carla Pérez', email: 'carla@policonsultorio.test', roles: ['profesional', 'paciente'] },
  { nombre: 'Rocío Sosa', email: 'rocio@policonsultorio.test', roles: ['recepcion'] },
  { nombre: 'Alicia Romero', email: 'alicia@policonsultorio.test', roles: ['admin'] },
];

async function main() {
  // 1. Roles: upsert = "crealo si no existe; si existe, actualizalo"
  for (const rol of roles) {
    await prisma.rol.upsert({
      where: { nombre: rol.nombre },
      update: { descripcion: rol.descripcion },
      create: rol,
    });
  }

  // 2. Usuarios y sus roles
  for (const datos of usuarios) {
    const usuario = await prisma.usuario.upsert({
      where: { email: datos.email },
      update: { nombre: datos.nombre },
      create: { nombre: datos.nombre, email: datos.email },
    });

    for (const nombreRol of datos.roles) {
      const rol = await prisma.rol.findUnique({ where: { nombre: nombreRol } });
      await prisma.usuarioRol.upsert({
        where: { usuarioId_rolId: { usuarioId: usuario.id, rolId: rol.id } },
        update: {},
        create: { usuarioId: usuario.id, rolId: rol.id },
      });
    }
  }

  console.log(`Datos ficticios cargados: ${roles.length} roles y ${usuarios.length} usuarios.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());