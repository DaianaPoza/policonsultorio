import { Router } from 'express';
import { z } from 'zod';
import prisma from '../db.js';
import { requiereSesion } from '../middlewares/requiereSesion.js';
import { calcularAgenda } from '../servicios/agenda.js';
import { fechaHoyArgentina } from '../servicios/horarios.js';
const router = Router();
router.use(requiereSesion);

// ---------------------------------------------------------------
// GET /api/profesionales?especialidadId=1 → profesionales (filtro opcional)
// ---------------------------------------------------------------
const esquemaFiltro = z.object({
  especialidadId: z.coerce.number().int().positive().optional(),
});

router.get('/', async (req, res) => {
  const filtro = esquemaFiltro.safeParse(req.query);
  if (!filtro.success) {
    return res.status(400).json({ error: 'Filtro inválido' });
  }
  const { especialidadId } = filtro.data;

  const profesionales = await prisma.profesional.findMany({
    where: {
           usuario: { activo: true, roles: { some: { rol: { nombre: 'profesional' } } } },
      ...(especialidadId && { especialidades: { some: { especialidadId } } }),
    },
    select: {
      id: true,
      matricula: true,
      usuario: { select: { nombre: true } },
      especialidades: { select: { especialidad: { select: { id: true, nombre: true } } } },
      disponibilidades: { select: { diaSemana: true } },
            // Solo fechas de bloqueos vigentes o futuros. El MOTIVO no se envía: es información interna.
      bloqueos: {
        where: { hasta: { gte: new Date(`${fechaHoyArgentina()}T00:00:00Z`) } },
        select: { desde: true, hasta: true },
      },
    },
    orderBy: { usuario: { nombre: 'asc' } },
  });

  res.json(
    profesionales.map((p) => ({
      id: p.id,
      nombre: p.usuario.nombre,
      matricula: p.matricula,
      especialidades: p.especialidades.map((e) => e.especialidad),
      diasAtencion: [...new Set(p.disponibilidades.map((d) => d.diaSemana))].sort(),
            bloqueos: p.bloqueos.map((b) => ({ desde: b.desde.toISOString().slice(0, 10), hasta: b.hasta.toISOString().slice(0, 10) })),
    }))
  );
});

// ---------------------------------------------------------------
// GET /api/profesionales/:id/horarios?fecha=2026-11-16 → horarios LIBRES
// ---------------------------------------------------------------
const esquemaHorarios = z.object({
  fecha: z.iso.date('Fecha inválida (formato AAAA-MM-DD)'),
});

router.get('/:id/horarios', async (req, res) => {
  const consulta = esquemaHorarios.safeParse(req.query);
  if (!consulta.success) {
    return res.status(400).json({ error: consulta.error.issues[0].message });
  }
  const { fecha } = consulta.data;

  const agenda = await calcularAgenda(req.params.id, fecha);
  if (agenda.error) return res.status(agenda.estado).json({ error: agenda.error });

  res.json({
    fecha,
    profesional: { id: agenda.profesional.id, nombre: agenda.profesional.usuario.nombre },
    // Solo los libres, y sin el campo interno "libre"
    horarios: agenda.horarios.filter((h) => h.libre).map(({ libre, ...h }) => h),
  });
});

export default router;