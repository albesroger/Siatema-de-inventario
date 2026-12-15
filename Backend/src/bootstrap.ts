import { randomUUID } from "crypto";

import { prisma } from "./config/database.js";

/**
 * Garantiza que exista al menos un dispositivo activo. Ventas, entradas,
 * salidas y ajustes requieren un dispositivo, así que una instalación
 * nueva debe poder operar sin configuración manual.
 */
export const asegurarDispositivoPorDefecto = async (): Promise<void> => {
  const existente = await prisma.dispositivo.findFirst({
    select: { id: true },
  });

  if (existente) return;

  await prisma.dispositivo.create({
    data: {
      nombre: "Caja principal",
      identificador: `desktop-${randomUUID()}`,
      tipo: "DESKTOP",
      estado: "ACTIVO",
    },
  });

  console.log("Dispositivo por defecto creado");
};
