-- CreateEnum
CREATE TYPE "resultado_devolucion" AS ENUM ('aprobada', 'rehacer');

-- CreateTable
CREATE TABLE "devoluciones" (
    "id" TEXT NOT NULL,
    "entrega_id" TEXT NOT NULL,
    "profesional_id" TEXT NOT NULL,
    "comentario" TEXT NOT NULL,
    "resultado" "resultado_devolucion" NOT NULL,
    "creada_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizada_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "devoluciones_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "devoluciones_entrega_id_key" ON "devoluciones"("entrega_id");

-- AddForeignKey
ALTER TABLE "devoluciones" ADD CONSTRAINT "devoluciones_entrega_id_fkey" FOREIGN KEY ("entrega_id") REFERENCES "entregas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "devoluciones" ADD CONSTRAINT "devoluciones_profesional_id_fkey" FOREIGN KEY ("profesional_id") REFERENCES "profesionales"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
