import "dotenv/config";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../generated/prisma/client";
import { migrarBaseDeDatosSiEsNecesario } from "../utils/migracion-db.js";

// Las instalaciones existentes pueden tener el esquema multi-negocio.
// Debe migrarse antes de que Prisma ejecute cualquier consulta.
migrarBaseDeDatosSiEsNecesario();

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL!,
});

export const prisma = new PrismaClient({ adapter });

/**
 * Configuración de SQLite orientada a un uso de escritorio con varias
 * peticiones concurrentes:
 * - WAL permite leer mientras se escribe y reduce bloqueos.
 * - busy_timeout evita fallos inmediatos si la BD está ocupada.
 * - synchronous=NORMAL es seguro con WAL y más rápido.
 * - foreign_keys asegura la integridad referencial.
 */
export const configurarSqlite = async (): Promise<void> => {
  try {
    await prisma.$queryRawUnsafe("PRAGMA journal_mode = WAL");
    await prisma.$queryRawUnsafe("PRAGMA busy_timeout = 5000");
    await prisma.$queryRawUnsafe("PRAGMA synchronous = NORMAL");
    await prisma.$queryRawUnsafe("PRAGMA foreign_keys = ON");
  } catch (error) {
    console.warn("No se pudieron aplicar los PRAGMA de SQLite:", error);
  }
};
