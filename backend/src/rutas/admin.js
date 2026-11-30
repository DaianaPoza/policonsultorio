import { Router } from 'express';
import { z } from 'zod';
import prisma from '../db.js';
import { auth } from '../auth.js';
import { requiereSesion } from '../middlewares/requiereSesion.js';
import { requiereRol } from '../middlewares/requiereRol.js';
import { registrarAuditoria } from '../servicios/auditoria.js';
import { esCuentaProtegida, MENSAJE_CUENTA_DEMO } from '../servicios/demo.js'; // 16C

const router = Router();

// TODO este archivo es solo para administración
router.use(requiereSesion, requiereRol('admin'));

const ROLES = ['paciente', 'profesional', 'recepcion', 'admin'];

function responderErrorValidacion(res, resultado) {
  return res.status(400).json({
    error: 'Datos inválidos',
    detalles: resultado.error.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message })),
  });
}

// ===================== esquemas de validación =====================

const esquemaFichaProfesional = z.object({
  matricula: z.string().trim().min(3, 'La matrícula es demasiado corta').max(30),
  especialidadIds: z.array(z.coerce.number().int().positive()).min(1, 'Elegí al menos una especialidad'),
});

const esquemaFichaPaciente = z.object({
  dni: z.string().trim().regex(/^\d{7,8}$/, 'El DNI debe tener 7 u 8 números'),
  fechaNacimiento: z.iso.date('Fecha inválida (formato AAAA-MM-DD)'),
  telefono: z.string().trim().max(30).optional(),
});

// Cuentas de PERSONAL. Los pacientes se siguen creando desde "Nuevo paciente".
const esquemaNuevaCuenta = z
  .object({
    nombre: z.string().trim().min(2, 'El nombre es demasiado corto').max(100),
    email: z.string().trim().toLowerCase().pipe(z.email('Email inválido')),
    claveTemporal: z.string().min(8, 'La contraseña temporal debe tener al menos 8 caracteres').max(100),
    roles: z.array(z.enum(['profesional', 'recepcion', 'admin'], 'Rol inválido')).min(1, 'Elegí al menos un rol'),
    profesional: esquemaFichaProfesional.optional(),
  })
  .refine((d) => !d.roles.includes('profesional') || d.profesional, {
    message: 'Para el rol profesional completá matrícula y especialidades',
    path: ['profesional'],
  });

const esquemaRoles = z.object({
  roles: z.array(z.enum(ROLES, 'Rol inválido')).min(1, 'La cuenta tiene que tener al menos un rol'),
  profesional: esquemaFichaProfesional.optional(), // solo si se agrega "profesional" y no tiene ficha
  paciente: esquemaFichaPaciente.optional(), // solo si se agrega "paciente" y no tiene ficha
});

const esquemaEstado = z.object({
  activo: z.boolean('Indicá true o false'),
});

// ===================== ayudantes =====================

const seleccionCuenta = {
  id: true,
  nombre: true,
  email: true,
  activo: true,
  creadoEn: true,
  roles: { select: { rol: { select: { nombre: true } } } },
  profesional: {
    select: { id: true, matricula: true, especialidades: { select: { especialidad: { select: { id: true, nombre: true } } } } },
  },
  paciente: { select: { id: true } },
};

function darFormaCuenta(u) {
  return {
    id: u.id,
    nombre: u.nombre,
    email: u.email,
    activo: u.activo,
    creadoEn: u.creadoEn,
    roles: u.roles.map((r) => r.rol.nombre),
    profesional: u.profesional
      ? { id: u.profesional.id, matricula: u.profesional.matricula, especialidades: u.profesional.especialidades.map((e) => e.especialidad) }
      : null,
    pacienteId: u.paciente?.id ?? null,
  };
}

async function obtenerCuenta(id) {
  const usuario = await prisma.usuario.findUnique({ where: { id }, select: seleccionCuenta });
  return usuario ? darFormaCuenta(usuario) : null;
}

// ¿Cuántas OTRAS cuentas de administración activas hay? (para no dejar el sistema sin admin)
function contarOtrosAdminsActivos(usuarioId) {
  return prisma.usuario.count({
    where: { id: { not: usuarioId }, activo: true, roles: { some: { rol: { nombre: 'admin' } } } },
  });
}

// Devuelve las especialidades sin repetir, o null si alguna no existe
async function validarEspecialidades(ids) {
  const unicas = [...new Set(ids)];
  const existentes = await prisma.especialidad.count({ where: { id: { in: unicas } } });
  return existentes === unicas.length ? unicas : null;
}

// ---------------------------------------------------------------
// GET /api/admin/usuarios → todas las cuentas con sus roles
// (sin contraseñas, sin datos clínicos)
// ---------------------------------------------------------------
router.get('/usuarios', async (req, res) => {
  const usuarios = await prisma.usuario.findMany({ select: seleccionCuenta, orderBy: { nombre: 'asc' } });
  res.json(usuarios.map(darFormaCuenta));
});

// ---------------------------------------------------------------
// POST /api/admin/usuarios → nueva cuenta de personal
// ---------------------------------------------------------------
router.post('/usuarios', async (req, res) => {
  const resultado = esquemaNuevaCuenta.safeParse(req.body);
  if (!resultado.success) return responderErrorValidacion(res, resultado);
  const datos = resultado.data;
  const roles = [...new Set(datos.roles)];

  if (await prisma.usuario.findUnique({ where: { email: datos.email } })) {
    return res.status(409).json({ error: 'Ya existe una cuenta con ese email' });
  }

  let especialidadIds = [];
  if (roles.includes('profesional')) {
    especialidadIds = await validarEspecialidades(datos.profesional.especialidadIds);
    if (!especialidadIds) return res.status(400).json({ error: 'Alguna especialidad no existe' });
    if (await prisma.profesional.findUnique({ where: { matricula: datos.profesional.matricula } })) {
      return res.status(409).json({ error: 'Ya existe un profesional con esa matrícula' });
    }
  }

  // Misma función de hash que usa Better Auth: nunca guardamos la contraseña en texto plano
  const contextoAuth = await auth.$context;
  const hash = await contextoAuth.password.hash(datos.claveTemporal);

  let usuarioId;
  try {
    usuarioId = await prisma.$transaction(async (tx) => {
      const usuario = await tx.usuario.create({ data: { nombre: datos.nombre, email: datos.email } });
      await tx.cuenta.create({
        data: { userId: usuario.id, accountId: usuario.id, providerId: 'credential', password: hash },
      });
      const filasRol = await tx.rol.findMany({ where: { nombre: { in: roles } } });
      await tx.usuarioRol.createMany({ data: filasRol.map((r) => ({ usuarioId: usuario.id, rolId: r.id })) });

      if (roles.includes('profesional')) {
        await tx.profesional.create({
          data: {
            usuarioId: usuario.id,
            matricula: datos.profesional.matricula,
            especialidades: { create: especialidadIds.map((id) => ({ especialidadId: id })) },
          },
        });
      }
      return usuario.id;
    });
  } catch (error) {
    if (error.code === 'P2002') return res.status(409).json({ error: 'El email o la matrícula ya existen' });
    throw error;
  }

  await registrarAuditoria({
    usuarioId: req.usuario.id,
    accion: 'crear_cuenta',
    entidad: 'usuario',
    entidadId: usuarioId,
    detalle: { roles },
  });
  res.status(201).json(await obtenerCuenta(usuarioId));
});

// ---------------------------------------------------------------
// PUT /api/admin/usuarios/:id/roles → reemplaza los roles de una cuenta
// ---------------------------------------------------------------
router.put('/usuarios/:id/roles', async (req, res) => {
  const resultado = esquemaRoles.safeParse(req.body);
  if (!resultado.success) return responderErrorValidacion(res, resultado);
  const datos = resultado.data;

  const objetivo = await prisma.usuario.findUnique({
    where: { id: req.params.id },
    select: {
      id: true,
      email: true, // 16C
      activo: true,
      roles: { select: { rol: { select: { nombre: true } } } },
      profesional: { select: { id: true } },
      paciente: { select: { id: true } },
    },
  });
  if (!objetivo) return res.status(404).json({ error: 'Cuenta no encontrada' });

  // 16C: las cuentas de la demo no se modifican
  if (esCuentaProtegida(objetivo.email)) return res.status(403).json({ error: MENSAJE_CUENTA_DEMO });

  const antes = objetivo.roles.map((r) => r.rol.nombre);
  const nuevos = [...new Set(datos.roles)];
  const esLaPropia = objetivo.id === req.usuario.id;
  const pierdeAdmin = antes.includes('admin') && !nuevos.includes('admin');

  // Reglas de seguridad: nadie se quita a sí mismo el rol admin, y siempre queda al menos un admin
  if (esLaPropia && pierdeAdmin) {
    return res.status(409).json({ error: 'No podés quitarte a vos mismo/a el rol de administración' });
  }
  if (pierdeAdmin && objetivo.activo && (await contarOtrosAdminsActivos(objetivo.id)) === 0) {
    return res.status(409).json({ error: 'Tiene que quedar al menos una cuenta de administración activa' });
  }

  // Si se agrega un rol que necesita ficha y la cuenta no la tiene, hay que mandarla
  const crearFichaProfesional = nuevos.includes('profesional') && !objetivo.profesional;
  const crearFichaPaciente = nuevos.includes('paciente') && !objetivo.paciente;

  let especialidadIds = [];
  if (crearFichaProfesional) {
    if (!datos.profesional) return res.status(400).json({ error: 'Para el rol profesional completá matrícula y especialidades' });
    especialidadIds = await validarEspecialidades(datos.profesional.especialidadIds);
    if (!especialidadIds) return res.status(400).json({ error: 'Alguna especialidad no existe' });
  }
  if (crearFichaPaciente && !datos.paciente) {
    return res.status(400).json({ error: 'Para el rol paciente completá DNI y fecha de nacimiento' });
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.usuarioRol.deleteMany({ where: { usuarioId: objetivo.id } });
      const filasRol = await tx.rol.findMany({ where: { nombre: { in: nuevos } } });
      await tx.usuarioRol.createMany({ data: filasRol.map((r) => ({ usuarioId: objetivo.id, rolId: r.id })) });

      if (crearFichaProfesional) {
        await tx.profesional.create({
          data: {
            usuarioId: objetivo.id,
            matricula: datos.profesional.matricula,
            especialidades: { create: especialidadIds.map((id) => ({ especialidadId: id })) },
          },
        });
      }
      if (crearFichaPaciente) {
        await tx.paciente.create({
          data: {
            usuarioId: objetivo.id,
            dni: datos.paciente.dni,
            fechaNacimiento: new Date(datos.paciente.fechaNacimiento),
            telefono: datos.paciente.telefono || null,
            creadoPorId: req.usuario.id,
          },
        });
      }

      // Cerramos sus sesiones abiertas: al volver a entrar, tendrá los permisos nuevos
      if (!esLaPropia) await tx.sesion.deleteMany({ where: { userId: objetivo.id } });
    });
  } catch (error) {
    if (error.code === 'P2002') return res.status(409).json({ error: 'La matrícula o el DNI ya pertenecen a otra cuenta' });
    throw error;
  }

  await registrarAuditoria({
    usuarioId: req.usuario.id,
    accion: 'cambiar_roles',
    entidad: 'usuario',
    entidadId: objetivo.id,
    detalle: { antes, despues: nuevos },
  });
  res.json(await obtenerCuenta(objetivo.id));
});

// ---------------------------------------------------------------
// PATCH /api/admin/usuarios/:id/estado → activar o desactivar (nunca borrar)
// ---------------------------------------------------------------
router.patch('/usuarios/:id/estado', async (req, res) => {
  const resultado = esquemaEstado.safeParse(req.body);
  if (!resultado.success) return responderErrorValidacion(res, resultado);
  const { activo } = resultado.data;

  const objetivo = await prisma.usuario.findUnique({
    where: { id: req.params.id },
    select: { id: true, email: true, activo: true, roles: { select: { rol: { select: { nombre: true } } } } }, // 16C: email
  });
  if (!objetivo) return res.status(404).json({ error: 'Cuenta no encontrada' });

  // 16C: las cuentas de la demo no se modifican
  if (esCuentaProtegida(objetivo.email)) return res.status(403).json({ error: MENSAJE_CUENTA_DEMO });

  if (objetivo.id === req.usuario.id) {
    return res.status(409).json({ error: 'No podés cambiar el estado de tu propia cuenta' });
  }
  const esAdmin = objetivo.roles.some((r) => r.rol.nombre === 'admin');
  if (!activo && esAdmin && objetivo.activo && (await contarOtrosAdminsActivos(objetivo.id)) === 0) {
    return res.status(409).json({ error: 'Tiene que quedar al menos una cuenta de administración activa' });
  }

  await prisma.$transaction(async (tx) => {
    await tx.usuario.update({ where: { id: objetivo.id }, data: { activo } });
    if (!activo) await tx.sesion.deleteMany({ where: { userId: objetivo.id } }); // la saca de inmediato
  });

  await registrarAuditoria({
    usuarioId: req.usuario.id,
    accion: activo ? 'activar_cuenta' : 'desactivar_cuenta',
    entidad: 'usuario',
    entidadId: objetivo.id,
  });
  res.json(await obtenerCuenta(objetivo.id));
});

export default router;