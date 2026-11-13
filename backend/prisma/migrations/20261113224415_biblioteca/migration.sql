-- CreateEnum
CREATE TYPE "tipo_contenido" AS ENUM ('articulo', 'video');

-- CreateEnum
CREATE TYPE "visibilidad_contenido" AS ENUM ('publica', 'pacientes');

-- CreateTable
CREATE TABLE "contenidos" (
    "id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "resumen" TEXT NOT NULL,
    "cuerpo" TEXT NOT NULL,
    "tipo" "tipo_contenido" NOT NULL DEFAULT 'articulo',
    "video_url" TEXT,
    "visibilidad" "visibilidad_contenido" NOT NULL DEFAULT 'pacientes',
    "estado" "estado_publicacion" NOT NULL DEFAULT 'borrador',
    "autor_id" TEXT NOT NULL,
    "publicado_en" TIMESTAMP(3),
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "contenidos_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "contenidos" ADD CONSTRAINT "contenidos_autor_id_fkey" FOREIGN KEY ("autor_id") REFERENCES "profesionales"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
