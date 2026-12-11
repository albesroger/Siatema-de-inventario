import { randomUUID } from "crypto";

import { prisma } from "./config/database.js";

/**
 * Garantiza que el negocio tenga al menos un dispositivo activo.
 * Ventas, entradas, salidas y ajustes requieren un dispositivo, así que
 * una instalación nueva debe poder operar sin configuración manual.
 */
export const asegurarDispositivoPorDefecto = async (
  negocioId?: string,
): Promise<void> => {
  const negocio = negocioId
    ? await prisma.negocio.findUnique({ where: { id: negocioId } })
    : await prisma.negocio.findFirst({ orderBy: { created_at: "asc" } });

  if (!negocio) return;

  const existente = await prisma.dispositivo.findFirst({
    where: { negocioId: negocio.id },
    select: { id: true },
  });

  if (existente) return;

  await prisma.dispositivo.create({
    data: {
      negocioId: negocio.id,
      nombre: "Caja principal",
      identificador: `desktop-${randomUUID()}`,
      tipo: "DESKTOP",
      estado: "ACTIVO",
    },
  });

  console.log("Dispositivo por defecto creado para el negocio", negocio.id);
};
