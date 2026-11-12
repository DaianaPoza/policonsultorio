-- CreateEnum
CREATE TYPE "tipo_dato" AS ENUM ('alergia', 'medicacion', 'antecedente');

-- CreateEnum
CREATE TYPE "origen_dato" AS ENUM ('paciente', 'profesional');

-- CreateEnum
CREATE TYPE "estado_registro" AS ENUM ('borrador', 'firmado');

-- CreateTable
CREATE TABLE "historias_clinicas" (
    "id" TEXT NOT NULL,
    "paciente_id" TEXT NOT NULL,
    "creada_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "historias_clinicas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "datos_relevantes" (
    "id" TEXT NOT NULL,
    "historia_id" TEXT NOT NULL,
    "tipo" "tipo_dato" NOT NULL,
    "descripcion" TEXT NOT NULL,
    "origen" "origen_dato" NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "cargado_por_id" TEXT NOT NULL,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "datos_relevantes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "registros_clinicos" (
    "id" TEXT NOT NULL,
    "historia_id" TEXT NOT NULL,
    "profesional_id" TEXT NOT NULL,
    "turno_id" TEXT,
    "enmienda_de_id" TEXT,
    "motivo" TEXT NOT NULL,
    "antecedentes" TEXT,
    "evolucion" TEXT NOT NULL,
    "indicaciones" TEXT,
    "estado" "estado_registro" NOT NULL DEFAULT 'borrador',
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,
    "firmado_en" TIMESTAMP(3),

    CONSTRAINT "registros_clinicos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auditoria" (
    "id" SERIAL NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "accion" TEXT NOT NULL,
    "entidad" TEXT NOT NULL,
    "entidad_id" TEXT NOT NULL,
    "paciente_id" TEXT,
    "detalle" JSONB,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "historias_clinicas_paciente_id_key" ON "historias_clinicas"("paciente_id");

-- CreateIndex
CREATE UNIQUE INDEX "registros_clinicos_turno_id_key" ON "registros_clinicos"("turno_id");

-- CreateIndex
CREATE INDEX "auditoria_paciente_id_idx" ON "auditoria"("paciente_id");

-- AddForeignKey
ALTER TABLE "historias_clinicas" ADD CONSTRAINT "historias_clinicas_paciente_id_fkey" FOREIGN KEY ("paciente_id") REFERENCES "pacientes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "datos_relevantes" ADD CONSTRAINT "datos_relevantes_historia_id_fkey" FOREIGN KEY ("historia_id") REFERENCES "historias_clinicas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "datos_relevantes" ADD CONSTRAINT "datos_relevantes_cargado_por_id_fkey" FOREIGN KEY ("cargado_por_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registros_clinicos" ADD CONSTRAINT "registros_clinicos_historia_id_fkey" FOREIGN KEY ("historia_id") REFERENCES "historias_clinicas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registros_clinicos" ADD CONSTRAINT "registros_clinicos_profesional_id_fkey" FOREIGN KEY ("profesional_id") REFERENCES "profesionales"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registros_clinicos" ADD CONSTRAINT "registros_clinicos_turno_id_fkey" FOREIGN KEY ("turno_id") REFERENCES "turnos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registros_clinicos" ADD CONSTRAINT "registros_clinicos_enmienda_de_id_fkey" FOREIGN KEY ("enmienda_de_id") REFERENCES "registros_clinicos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auditoria" ADD CONSTRAINT "auditoria_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
