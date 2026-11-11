import { Router } from 'express';
import { z } from 'zod';
import prisma from '../db.js';
import { requiereSesion } from '../middlewares/requiereSesion.js';
import {
  generarHorarios,
  fechaHoyArgentina,
  sumarDias,
  DIAS_MAXIMOS_ANTICIPACION,
} from '../servicios/horarios.js';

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
      usuario: { activo: true },
      ...(especialidadId && { especialidades: { some: { especialidadId } } }),
    },
    select: {
      id: true,
      matricula: true,
      usuario: { select: { nombre: true } },
      especialidades: { select: { especialidad: { select: { id: true, nombre: true } } } },
      disponibilidades: { select: { diaSemana: true } },
    },
    orderBy: { usuario: { nombre: 'asc' } },
  });

  // Damos una forma más simple a la respuesta
  res.json(
    profesionales.map((p) => ({
      id: p.id,
      nombre: p.usuario.nombre,
      matricula: p.matricula,
      especialidades: p.especialidades.map((e) => e.especialidad),
      diasAtencion: [...new Set(p.disponibilidades.map((d) => d.diaSemana))].sort(),
   
    }))
  );
});

// ---------------------------------------------------------------
// GET /api/profesionales/:id/horarios?fecha=2026-11-16 → horarios posibles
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

  // Solo desde hoy y hasta 60 días adelante.
  // Las fechas "AAAA-MM-DD" se pueden comparar como texto: "2026-11-16" < "2026-12-01"
  const hoy = fechaHoyArgentina();
  const limite = sumarDias(hoy, DIAS_MAXIMOS_ANTICIPACION);
  if (fecha < hoy || fecha > limite) {
    return res.status(400).json({
      error: `Elegí una fecha entre hoy y los próximos ${DIAS_MAXIMOS_ANTICIPACION} días`,
    });
  }

  const profesional = await prisma.profesional.findUnique({
    where: { id: req.params.id },
    select: {
      id: true,
      usuario: { select: { nombre: true, activo: true } },
      disponibilidades: true,
    },
  });
  if (!profesional || !profesional.usuario.activo) {
    return res.status(404).json({ error: 'Profesional no encontrado' });
  }

  const horarios = generarHorarios(fecha, profesional.disponibilidades);

  res.json({
    fecha,
    profesional: { id: profesional.id, nombre: profesional.usuario.nombre },
    horarios,
  });
});

export default router;