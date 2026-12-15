import "dotenv/config";

import { migrarBaseDeDatosSiEsNecesario } from "../utils/migracion-db.js";

/**
 * Migra manualmente una base de datos existente al modelo de negocio único.
 *
 * Uso (desde Backend/):
 *   DATABASE_URL="file:./dev.db" npx tsx src/scripts/migrar-db.ts
 *
 * La migración se ejecuta automáticamente al arrancar el backend; este
 * script sirve para migrar una copia o revisar el resultado sin iniciar la
 * aplicación.
 */
const resultado = migrarBaseDeDatosSiEsNecesario();

if (!resultado.migrada) {
  console.log(
    "No hay nada que migrar: la base de datos no existe o ya está actualizada.",
  );
} else {
  console.log("Migración completada.");

  if (resultado.tablas !== undefined) {
    console.log(`Tablas reconstruidas: ${resultado.tablas}`);
  }

  if (resultado.backup) {
    console.log(`Copia de seguridad: ${resultado.backup}`);
  }
}
