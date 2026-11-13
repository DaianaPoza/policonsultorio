// Carga datos FICTICIOS para desarrollo. Se puede ejecutar varias veces sin duplicar.
import prisma from '../src/db.js';
import { auth } from '../src/auth.js';
import { fechaHoyArgentina, sumarDias, instanteArgentina } from '../src/servicios/horarios.js';
// Contraseña de prueba para todas las cuentas ficticias. Jamás usar algo así en producción.
const CLAVE_DE_PRUEBA = 'Prueba1234!';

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
  // Herramientas internas de Better Auth (incluye la función de hash que usa al iniciar sesión)
  const contextoAuth = await auth.$context;

  // 1. Roles
  for (const rol of roles) {
    await prisma.rol.upsert({
      where: { nombre: rol.nombre },
      update: { descripcion: rol.descripcion },
      create: rol,
    });
  }

  // 2. Usuarios, roles y contraseñas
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

    // Cuenta de tipo "credential" (email + contraseña) con la contraseña HASHEADA
    const hash = await contextoAuth.password.hash(CLAVE_DE_PRUEBA);
    const cuenta = await prisma.cuenta.findFirst({
      where: { userId: usuario.id, providerId: 'credential' },
    });

    if (cuenta) {
      await prisma.cuenta.update({ where: { id: cuenta.id }, data: { password: hash } });
    } else {
      await prisma.cuenta.create({
        data: {
          userId: usuario.id,
          accountId: usuario.id,
          providerId: 'credential',
          password: hash,
        },
      });
    }
  }


  // 3. Fichas de pacientes (datos ficticios), creadas "por" Rocío (recepción)
  const rocio = await prisma.usuario.findUnique({ where: { email: 'rocio@policonsultorio.test' } });
  const fichas = [
    { email: 'ana@policonsultorio.test', dni: '30000001', fechaNacimiento: '1990-05-10', telefono: '1150000001' },
    { email: 'luis@policonsultorio.test', dni: '30000002', fechaNacimiento: '1985-11-23', telefono: '1150000002' },
    { email: 'carla@policonsultorio.test', dni: '30000003', fechaNacimiento: '1978-02-14', telefono: '1150000003' },
  ];

  for (const ficha of fichas) {
    const usuario = await prisma.usuario.findUnique({ where: { email: ficha.email } });
    await prisma.paciente.upsert({
      where: { usuarioId: usuario.id },
      update: {},
      create: {
        usuarioId: usuario.id,
        dni: ficha.dni,
        fechaNacimiento: new Date(ficha.fechaNacimiento),
        telefono: ficha.telefono,
        creadoPorId: rocio.id,
      },
    });
  }



  // 4. Especialidades
  const especialidades = ['Traumatología', 'Clínica médica', 'Kinesiología'];
  for (const nombre of especialidades) {
    await prisma.especialidad.upsert({ where: { nombre }, update: {}, create: { nombre } });
  }

  // 5. Profesionales: matrícula, especialidades y disponibilidad semanal
  const profesionales = [
    {
      email: 'bruno@policonsultorio.test',
      matricula: 'MN 100001',
      especialidades: ['Traumatología', 'Kinesiología'],
      disponibilidad: [
        { diaSemana: 1, horaInicio: '09:00', horaFin: '13:00', duracionMin: 20 }, // lunes
        { diaSemana: 3, horaInicio: '09:00', horaFin: '13:00', duracionMin: 20 }, // miércoles
      ],
    },
    {
      email: 'carla@policonsultorio.test',
      matricula: 'MN 100002',
      especialidades: ['Clínica médica'],
      disponibilidad: [
        { diaSemana: 2, horaInicio: '14:00', horaFin: '18:00', duracionMin: 30 }, // martes
        { diaSemana: 4, horaInicio: '14:00', horaFin: '18:00', duracionMin: 30 }, // jueves
      ],
    },
  ];

  for (const datos of profesionales) {
    const usuario = await prisma.usuario.findUnique({ where: { email: datos.email } });
    const profesional = await prisma.profesional.upsert({
      where: { usuarioId: usuario.id },
      update: { matricula: datos.matricula },
      create: { usuarioId: usuario.id, matricula: datos.matricula },
    });

    for (const nombreEspecialidad of datos.especialidades) {
      const especialidad = await prisma.especialidad.findUnique({ where: { nombre: nombreEspecialidad } });
      await prisma.profesionalEspecialidad.upsert({
        where: {
          profesionalId_especialidadId: { profesionalId: profesional.id, especialidadId: especialidad.id },
        },
        update: {},
        create: { profesionalId: profesional.id, especialidadId: especialidad.id },
      });
    }

    // Disponibilidad: borramos la anterior y la volvemos a crear (así el seed es repetible)
    await prisma.disponibilidad.deleteMany({ where: { profesionalId: profesional.id } });
    await prisma.disponibilidad.createMany({
      data: datos.disponibilidad.map((bloque) => ({ ...bloque, profesionalId: profesional.id })),
    });
  }


  // 6. Turnos PASADOS de ejemplo para practicar "atendido / ausente".
  //    Se crean directo en la base: son datos históricos, no pasan por las reglas de reserva.
  const hoy = fechaHoyArgentina();
  const bruno = await prisma.profesional.findFirst({
    where: { usuario: { email: 'bruno@policonsultorio.test' } },
  });
  const traumatologia = await prisma.especialidad.findUnique({ where: { nombre: 'Traumatología' } });

  const turnosPasados = [
    { email: 'luis@policonsultorio.test', fecha: sumarDias(hoy, -1), hora: '10:00' },
    { email: 'carla@policonsultorio.test', fecha: sumarDias(hoy, -1), hora: '10:20' },
    { email: 'ana@policonsultorio.test', fecha: sumarDias(hoy, -2), hora: '11:00' },
  ];

  for (const t of turnosPasados) {
    const paciente = await prisma.paciente.findFirst({ where: { usuario: { email: t.email } } });
    const inicio = instanteArgentina(t.fecha, t.hora);
    await prisma.turno.upsert({
      where: {
        profesionalId_inicio_ocupaHorario: { profesionalId: bruno.id, inicio, ocupaHorario: true },
      },
      update: {},
      create: {
        pacienteId: paciente.id,
        profesionalId: bruno.id,
        especialidadId: traumatologia.id,
        inicio,
        fin: new Date(inicio.getTime() + 20 * 60 * 1000),
        creadoPorId: rocio.id,
        emailEstado: 'enviado',
      },
    });
  }


  // 7. Cursos de ejemplo (contenido ficticio y educativo)
  const carlaProfesional = await prisma.profesional.findFirst({
    where: { usuario: { email: 'carla@policonsultorio.test' } },
  });

  async function crearCursoSiNoExiste(datos) {
    const existente = await prisma.curso.findFirst({ where: { titulo: datos.titulo } });
    if (existente) return existente;
    return prisma.curso.create({ data: datos });
  }

  await crearCursoSiNoExiste({
    titulo: 'Escuela de espalda',
    descripcion: 'Aprendé a cuidar tu columna con información y ejercicios simples.',
    precio: 15000,
    estado: 'publicado',
    profesionales: { create: [{ profesionalId: bruno.id }] },
    modulos: {
      create: [
        {
          titulo: 'Conocer tu columna',
          orden: 1,
          clases: {
            create: [
              {
                titulo: 'La columna vertebral',
                orden: 1,
                contenido: 'La columna tiene tres curvas naturales: cervical, dorsal y lumbar. Mantenerlas ayuda a repartir las cargas.',
                videoUrl: 'https://www.example.com/video-columna',
                actividades: { create: [{ consigna: 'Describí con tus palabras las tres curvas de la columna.' }] },
              },
              {
                titulo: 'Postura al sentarse',
                orden: 2,
                contenido: 'Apoyá la espalda en el respaldo, los pies en el piso y la pantalla a la altura de los ojos.',
              },
            ],
          },
        },
        {
          titulo: 'Ejercicios',
          orden: 2,
          clases: {
            create: [
              {
                titulo: 'Rutina de movilidad',
                orden: 1,
                contenido: 'Tres ejercicios suaves de movilidad para hacer cada mañana, sin dolor.',
                actividades: { create: [{ consigna: 'Contá qué ejercicios hiciste esta semana y cómo te sentiste.' }] },
              },
            ],
          },
        },
      ],
    },
  });

  await crearCursoSiNoExiste({
    titulo: 'Alimentación saludable',
    descripcion: 'Conceptos básicos para armar un plato equilibrado.',
    precio: 10000,
    estado: 'publicado',
    profesionales: { create: [{ profesionalId: carlaProfesional.id }] },
    modulos: {
      create: [
        {
          titulo: 'El plato equilibrado',
          orden: 1,
          clases: {
            create: [
              {
                titulo: 'Grupos de alimentos',
                orden: 1,
                contenido: 'Verduras, proteínas, cereales y frutas: cuánto de cada uno.',
                actividades: { create: [{ consigna: 'Describí un almuerzo típico tuyo.' }] },
              },
            ],
          },
        },
      ],
    },
  });

  // Un curso en BORRADOR: ningún paciente debería poder verlo
  await crearCursoSiNoExiste({
    titulo: 'Curso en preparación',
    descripcion: 'Todavía no está publicado.',
    precio: 8000,
    estado: 'borrador',
    profesionales: { create: [{ profesionalId: bruno.id }] },
  });


  // 8. Biblioteca educativa (contenido ficticio)
  const contenidosEjemplo = [
    {
      titulo: '¿Qué es la lumbalgia?',
      resumen: 'Qué es el dolor lumbar, por qué aparece y cuándo consultar.',
      cuerpo: 'La lumbalgia es el dolor en la parte baja de la espalda. En la mayoría de los casos mejora en pocas semanas con actividad física suave.\n\nConsultá si el dolor baja por la pierna, si aparece debilidad o si no mejora en 6 semanas.',
      tipo: 'articulo',
      visibilidad: 'publica',
      estado: 'publicado',
      publicadoEn: new Date(),
      autorId: bruno.id,
    },
    {
      titulo: 'Ejercicios después de un esguince de tobillo',
      resumen: 'Una rutina progresiva para recuperar movilidad y fuerza.',
      cuerpo: 'Primera semana: movimientos suaves del tobillo sin dolor.\nSegunda semana: apoyo progresivo y equilibrio.\n\nSi el dolor aumenta, suspendé y consultá.',
      tipo: 'video',
      videoUrl: 'https://www.example.com/video-esguince',
      visibilidad: 'pacientes',
      estado: 'publicado',
      publicadoEn: new Date(),
      autorId: bruno.id,
    },
    {
      titulo: 'Guía de postura en el trabajo',
      resumen: 'Borrador en preparación sobre ergonomía.',
      cuerpo: 'Contenido todavía en preparación. Pendiente de revisión antes de publicar.',
      tipo: 'articulo',
      visibilidad: 'publica',
      estado: 'borrador',
      autorId: bruno.id,
    },
    {
      titulo: 'Hábitos saludables para el día a día',
      resumen: 'Pequeños cambios que suman: hidratación, descanso y movimiento.',
      cuerpo: 'Tomá agua a lo largo del día, intentá dormir entre 7 y 8 horas y sumá al menos 30 minutos de caminata.',
      tipo: 'articulo',
      visibilidad: 'publica',
      estado: 'publicado',
      publicadoEn: new Date(),
      autorId: carlaProfesional.id,
    },
  ];

  for (const datos of contenidosEjemplo) {
    const existente = await prisma.contenido.findFirst({ where: { titulo: datos.titulo } });
    if (!existente) await prisma.contenido.create({ data: datos });
  }





  console.log(`Datos ficticios cargados: ${roles.length} roles y ${usuarios.length} usuarios.`);
  console.log(`Contraseña de prueba para todos: ${CLAVE_DE_PRUEBA}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());