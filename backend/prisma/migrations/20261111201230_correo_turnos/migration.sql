-- CreateEnum
CREATE TYPE "estado_email" AS ENUM ('pendiente', 'enviado', 'fallido');

-- AlterTable
ALTER TABLE "turnos" ADD COLUMN     "email_error" TEXT,
ADD COLUMN     "email_estado" "estado_email" NOT NULL DEFAULT 'pendiente';
