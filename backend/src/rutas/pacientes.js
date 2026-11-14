import { Router } from 'express';
import { z } from 'zod';
import prisma from '../db.js';
import { auth } from '../auth.js';
import { requiereSesion } from '../middlewares/requiereSesion.js';
import { requiereRol } from '../middlewares/requiereRol.js';

const router = Router();

// Todas las rutas de este archivo requieren sesión
router.use(requiereSesion);

// Qué datos devolvemos de un paciente (nunca contraseñas ni datos internos)
const seleccionPaciente = {
  id: true,
  dni: true,
  fechaNacimiento: true,
  telefono: true,
  creadoEn: true,
  usuario: { select: { nombre: true, email: true } },
};

// Reglas de validación para crear un paciente
const esquemaNuevoPaciente = z.object({
  nombre: z.string().trim().min(2, 'El nombre es demasiado corto').max(100),
  email: z.string().trim().toLowerCase().pipe(z.email('Email inválido')),
  dni: z.string().trim().regex(/^\d{7,8}$/, 'El DNI debe tener 7 u 8 números'),
  fechaNacimiento: z.iso.date('Fecha inválida (formato AAAA-MM-DD)'),
  telefono: z.string().trim().max(30).optional(),
  claveTemporal: z.string().min(8, 'La contraseña temporal debe tener al menos 8 caracteres').max(100),
});

// ---------------------------------------------------------------
// POST /api/pacientes → crear paciente (solo personal)
// ---------------------------------------------------------------
router.post('/', requiereRol('recepcion', 'admin', 'profesional'), async (req, res) => {
  // 1. Validar los datos recibidos
  const resultado = esquemaNuevoPaciente.safeParse(req.body);
  if (!resultado.success) {
    return res.status(400).json({
      error: 'Datos inválidos',
      detalles: resultado.error.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message })),
    });
  }
  const datos = resultado.data;

  // 2. Verificar duplicados (mensaje claro para el personal)
  const emailExiste = await prisma.usuario.findUnique({ where: { email: datos.email } });
  if (emailExiste) return res.status(409).json({ error: 'Ya existe una cuenta con ese email' });

  const dniExiste = await prisma.paciente.findUnique({ where: { dni: datos.dni } });
  if (dniExiste) return res.status(409).json({ error: 'Ya existe un paciente con ese DNI' });

  // 3. Hashear la contraseña temporal con la misma función que usa Better Auth
  const contextoAuth = await auth.$context;
  const hash = await contextoAuth.password.hash(datos.claveTemporal);

  try {
    // 4. Transacción: o se crean TODAS las filas, o ninguna
    const paciente = await prisma.$transaction(async (tx) => {
      const usuario = await tx.usuario.create({
        data: { nombre: datos.nombre, email: datos.email },
      });
      await tx.cuenta.create({
        data: { userId: usuario.id, accountId: usuario.id, providerId: 'credential', password: hash },
      });
      const rolPaciente = await tx.rol.findUnique({ where: { nombre: 'paciente' } });
      await tx.usuarioRol.create({ data: { usuarioId: usuario.id, rolId: rolPaciente.id } });

      return tx.paciente.create({
        data: {
          usuarioId: usuario.id,
          dni: datos.dni,
          fechaNacimiento: new Date(datos.fechaNacimiento),
          telefono: datos.telefono,
          creadoPorId: req.usuario.id, // trazabilidad: quién lo creó
        },
        select: seleccionPaciente,
      });
    });

    res.status(201).json(paciente);
  } catch (error) {
    // P2002 = violación de @unique (por ejemplo, dos personas creando el mismo DNI a la vez)
    if (error.code === 'P2002') {
      return res.status(409).json({ error: 'Ya existe una cuenta con ese email o DNI' });
    }
    throw error; // otros errores → manejador general (500)
  }
});

// ---------------------------------------------------------------
// GET /api/pacientes → listado completo (solo recepción y admin)
// ---------------------------------------------------------------
router.get('/', requiereRol('recepcion', 'admin'), async (req, res) => {
  const pacientes = await prisma.paciente.findMany({
    select: seleccionPaciente,
    orderBy: { usuario: { nombre: 'asc' } },
  });
  res.json(pacientes);
});

// ---------------------------------------------------------------
// GET /api/pacientes/yo → la ficha del paciente que inició sesión
// (va ANTES de /:id, si no Express interpretaría "yo" como un id)
// ---------------------------------------------------------------
router.get('/yo', requiereRol('paciente'), async (req, res) => {
  const paciente = await prisma.paciente.findUnique({
    where: { usuarioId: req.usuario.id },
    select: seleccionPaciente,
  });
  if (!paciente) return res.status(404).json({ error: 'No hay ficha de paciente asociada a tu cuenta' });
  res.json(paciente);
});

// ---------------------------------------------------------------
// GET /api/pacientes/:id → una ficha concreta
// Regla por RELACIÓN: el propio paciente, o recepción/admin
// ---------------------------------------------------------------
router.get('/:id', async (req, res) => {
  const paciente = await prisma.paciente.findUnique({
    where: { id: req.params.id },
    select: { ...seleccionPaciente, usuarioId: true },
  });
  if (!paciente) return res.status(404).json({ error: 'Paciente no encontrado' });

  const esPersonalAdministrativo = req.usuario.roles.some((r) => ['recepcion', 'admin'].includes(r));
  const esSuPropiaFicha = paciente.usuarioId === req.usuario.id;

  if (!esPersonalAdministrativo && !esSuPropiaFicha) {
    return res.status(403).json({ error: 'No tenés permiso para ver este paciente' });
  }

  const { usuarioId, ...ficha } = paciente; // no exponemos el id interno del usuario
  res.json(ficha);
});


// Reglas para editar la ficha (el email y la contraseña NO se editan acá)
const esquemaEdicionPaciente = z.object({
  nombre: z.string().trim().min(2, 'El nombre es demasiado corto').max(100),
  dni: z.string().trim().regex(/^\d{7,8}$/, 'El DNI debe tener 7 u 8 números'),
  fechaNacimiento: z.iso.date('Fecha inválida (formato AAAA-MM-DD)'),
  telefono: z.string().trim().max(30).optional(),
});

// ---------------------------------------------------------------
// PUT /api/pacientes/:id → editar datos de la ficha (solo recepción y admin)
// Solo datos administrativos: nunca toca la historia clínica.
// ---------------------------------------------------------------
router.put('/:id', requiereRol('recepcion', 'admin'), async (req, res) => {
  const resultado = esquemaEdicionPaciente.safeParse(req.body);
  if (!resultado.success) {
    return res.status(400).json({
      error: 'Datos inválidos',
      detalles: resultado.error.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message })),
    });
  }
  const datos = resultado.data;

  const existente = await prisma.paciente.findUnique({
    where: { id: req.params.id },
    select: { id: true, usuarioId: true },
  });
  if (!existente) return res.status(404).json({ error: 'Paciente no encontrado' });

  // El DNI no puede quedar repetido con OTRO paciente
  const otroConEseDni = await prisma.paciente.findFirst({
    where: { dni: datos.dni, NOT: { id: existente.id } },
    select: { id: true },
  });
  if (otroConEseDni) return res.status(409).json({ error: 'Ya existe otro paciente con ese DNI' });

  try {
    // El nombre está en "usuarios" y el resto en "pacientes": se actualizan juntos o ninguno
    const paciente = await prisma.$transaction(async (tx) => {
      await tx.usuario.update({ where: { id: existente.usuarioId }, data: { nombre: datos.nombre } });
      return tx.paciente.update({
        where: { id: existente.id },
        data: {
          dni: datos.dni,
          fechaNacimiento: new Date(datos.fechaNacimiento),
          telefono: datos.telefono || null,
        },
        select: seleccionPaciente,
      });
    });
    res.json(paciente);
  } catch (error) {
    if (error.code === 'P2002') return res.status(409).json({ error: 'Ya existe otro paciente con ese DNI' });
    throw error;
  }
});







export default router;