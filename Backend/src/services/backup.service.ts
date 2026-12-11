import fs from "node:fs";
import path from "node:path";

import { prisma } from "../config/database.js";

const MAX_BACKUPS = 7;
const INTERVALO_MS = 6 * 60 * 60 * 1000;

let temporizador: NodeJS.Timeout | null = null;

const rutaBaseDeDatos = (): string | null => {
  const url = process.env.DATABASE_URL;

  if (!url || !url.startsWith("file:")) return null;

  const ruta = url.slice("file:".length);

  if (!ruta || ruta.startsWith(":memory:")) return null;

  return path.isAbsolute(ruta) ? ruta : path.resolve(process.cwd(), ruta);
};

const directorioBackups = (rutaDb: string): string => {
  if (process.env.BACKUP_DIR) {
    return path.resolve(process.env.BACKUP_DIR);
  }

  return path.join(path.dirname(rutaDb), "backups");
};

/**
 * Crea una copia consistente de SQLite usando VACUUM INTO, que funciona
 * aunque la base de datos esté abierta y en modo WAL.
 */
export const crearBackup = async (): Promise<string | null> => {
  const rutaDb = rutaBaseDeDatos();

  if (!rutaDb || !fs.existsSync(rutaDb)) return null;

  const directorio = directorioBackups(rutaDb);

  fs.mkdirSync(directorio, { recursive: true });

  const marca = new Date().toISOString().replace(/[:.]/g, "-");
  const sufijo = Math.random().toString(36).slice(2, 8);
  const destino = path.join(directorio, `inventario-${marca}-${sufijo}.db`);

  try {
    const destinoEscapado = destino.replace(/'/g, "''");
    await prisma.$executeRawUnsafe(`VACUUM INTO '${destinoEscapado}'`);
  } catch (error) {
    console.error("No se pudo crear la copia de seguridad:", error);

    if (fs.existsSync(destino)) {
      fs.rmSync(destino, { force: true });
    }

    return null;
  }

  // Conserva solo las copias más recientes.
  const copias = fs
    .readdirSync(directorio)
    .filter((archivo) => archivo.startsWith("inventario-") && archivo.endsWith(".db"))
    .sort();

  while (copias.length > MAX_BACKUPS) {
    const antigua = copias.shift();

    if (antigua) {
      fs.rmSync(path.join(directorio, antigua), { force: true });
    }
  }

  console.log("Copia de seguridad creada:", destino);

  return destino;
};

export const iniciarBackups = async (): Promise<void> => {
  await crearBackup();

  temporizador = setInterval(() => {
    crearBackup().catch((error) => {
      console.error("Error en la copia de seguridad programada:", error);
    });
  }, INTERVALO_MS);

  // No impide que el proceso termine.
  temporizador.unref?.();
};

export const detenerBackups = (): void => {
  if (temporizador) {
    clearInterval(temporizador);
    temporizador = null;
  }
};
