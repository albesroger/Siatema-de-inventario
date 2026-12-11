import "dotenv/config";
import { execSync } from "child_process";
import { randomUUID } from "crypto";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../generated/prisma/client";

/**
 * Inicializa la base de datos SQLite que se empaqueta con la app de
 * escritorio: crea el esquema, el negocio por defecto y el dispositivo
 * inicial. No crea ningún usuario administrador: la aplicación pedirá
 * configurarlo en el primer arranque, evitando contraseñas por defecto.
 *
 * Para desarrollo, usa `npm run prisma:seed` para crear un administrador.
 *
 * Uso (desde Backend/):
 *   DATABASE_URL="file:./db/inventario.db" npx tsx src/scripts/init-db.ts
 */
const main = async () => {
  const dbUrl = process.env.DATABASE_URL!;

  console.log(`Inicializando base de datos en ${dbUrl} ...`);

  // Crea las tablas según el schema. El CLI de Prisma toma DATABASE_URL
  // de las variables de entorno (gana sobre .env).
  execSync("npx prisma db push", {
    stdio: "inherit",
    env: { ...process.env },
  });

  const adapter = new PrismaBetterSqlite3({ url: dbUrl });
  const prisma = new PrismaClient({ adapter });

  let negocio = await prisma.negocio.findFirst();

  if (!negocio) {
    negocio = await prisma.negocio.create({
      data: { nombre: "Mi Negocio", moneda: "CUP" },
    });
    console.log("Negocio creado:", negocio.nombre);
  } else {
    console.log("Negocio existente:", negocio.nombre);
  }

  const dispositivo = await prisma.dispositivo.findFirst({
    where: { negocioId: negocio.id },
  });

  if (!dispositivo) {
    await prisma.dispositivo.create({
      data: {
        negocioId: negocio.id,
        nombre: "Caja principal",
        identificador: `desktop-${randomUUID()}`,
        tipo: "DESKTOP",
        estado: "ACTIVO",
      },
    });
    console.log("Dispositivo por defecto creado.");
  } else {
    console.log("Dispositivo existente:", dispositivo.nombre);
  }

  const administradores = await prisma.usuario.count({
    where: { rol: "ADMINISTRADOR", estado: "ACTIVO" },
  });

  if (administradores > 0) {
    console.log("Ya existe un administrador; no se crea ninguno nuevo.");
  } else {
    console.log(
      "No se creó ningún administrador. La app solicitará configurarlo en el primer arranque.",
    );
  }

  await prisma.$disconnect();
  console.log("Base de datos inicializada correctamente.");
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
