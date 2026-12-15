import fs from "node:fs";
import path from "node:path";

import Database from "better-sqlite3";

/**
 * Migraciones del esquema SQLite.
 *
 * - v1: pasa de multi-negocio (`negocio_id` en todas las tablas) a una
 *   instalación de negocio único. SQLite no permite eliminar una columna
 *   que forma parte de un índice o de una restricción UNIQUE, y las claves
 *   únicas cambian (por ejemplo `usuario(username)` pasa a ser global), así
 *   que se reconstruye la base de datos a partir de la plantilla empaquetada
 *   conservando los datos.
 * - v2: agrega `usuario.sesion_version`, usada para revocar sesiones.
 * - v3: sincroniza tablas, columnas e índices nuevos con la plantilla
 *   empaquetada (por ejemplo `cierre_caja` y `venta.cierre_id`).
 *
 * La versión aplicada se guarda en `PRAGMA user_version`.
 */

export interface ResultadoMigracion {
  migrada: boolean;
  backup?: string;
  tablas?: number;
}

const VERSION_ESQUEMA = 3;

const marcaDeTiempo = () => new Date().toISOString().replace(/[:.]/g, "-");

const citar = (identificador: string) =>
  `"${identificador.replace(/"/g, '""')}"`;

const columnas = (
  db: Database,
  tabla: string,
  esquema = "main",
): string[] =>
  (
    db
      .prepare("SELECT name FROM pragma_table_info(?, ?)")
      .all(tabla, esquema) as Array<{ name: string }>
  ).map((columna) => columna.name);

interface InfoColumna {
  name: string;
  type: string;
  notnull: number;
  dflt_value: string | null;
}

const infoColumnas = (
  db: Database,
  tabla: string,
  esquema = "main",
): InfoColumna[] =>
  db
    .prepare(
      'SELECT name, type, "notnull", dflt_value FROM pragma_table_info(?, ?)',
    )
    .all(tabla, esquema) as InfoColumna[];

const contarFilas = (db: Database, tabla: string, esquema = "main") =>
  (
    db
      .prepare(`SELECT COUNT(*) AS total FROM ${citar(esquema)}.${citar(tabla)}`)
      .get() as { total: number }
  ).total;

const tablaExiste = (db: Database, tabla: string) =>
  Boolean(
    db
      .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?")
      .get(tabla),
  );

const versionEsquema = (db: Database) =>
  Number(db.pragma("user_version", { simple: true })) || 0;

const fijarVersionEsquema = (db: Database, version: number) => {
  if (!Number.isInteger(version) || version < 0) {
    throw new Error("Versión de esquema no válida");
  }

  db.pragma(`user_version = ${version}`);
};

export const rutaSqliteDesdeUrl = (url: string): string => {
  const ruta = url.replace(/^file:/, "");

  return path.isAbsolute(ruta) ? ruta : path.resolve(process.cwd(), ruta);
};

/**
 * Localiza la base de datos empaquetada que sirve como plantilla del
 * esquema nuevo. En producción vive en `resources/db/inventario.db`; en
 * desarrollo, en `Backend/db/inventario.db`.
 */
export const rutaPlantillaBaseDeDatos = (): string | null => {
  const candidatas: string[] = [];

  if (process.env.DB_TEMPLATE_PATH) {
    candidatas.push(process.env.DB_TEMPLATE_PATH);
  }

  const resourcesPath = (process as NodeJS.Process & {
    resourcesPath?: string;
  }).resourcesPath;

  if (resourcesPath) {
    candidatas.push(path.join(resourcesPath, "db", "inventario.db"));
  }

  candidatas.push(path.resolve(__dirname, "../../db/inventario.db"));

  return candidatas.find((candidata) => fs.existsSync(candidata)) ?? null;
};

interface Inspeccion {
  existeTablaUsuario: boolean;
  tieneNegocioId: boolean;
  negocios: number;
  version: number;
}

const inspeccionar = (dbFile: string): Inspeccion => {
  const db = new Database(dbFile);

  try {
    if (!tablaExiste(db, "usuario")) {
      return {
        existeTablaUsuario: false,
        tieneNegocioId: false,
        negocios: 0,
        version: versionEsquema(db),
      };
    }

    const negocios = tablaExiste(db, "negocio")
      ? (
          db.prepare("SELECT COUNT(*) AS total FROM negocio").get() as {
            total: number;
          }
        ).total
      : 0;

    return {
      existeTablaUsuario: true,
      tieneNegocioId: columnas(db, "usuario").includes("negocio_id"),
      negocios,
      version: versionEsquema(db),
    };
  } finally {
    db.close();
  }
};

const plantillaEsNegocioUnico = (db: Database): boolean => {
  if (!tablaExiste(db, "usuario")) return false;

  return !columnas(db, "usuario").includes("negocio_id");
};

/**
 * Reconstruye el archivo de base de datos con el esquema de la plantilla,
 * copiando los datos de las columnas comunes.
 */
const reconstruirBaseDeDatos = (
  dbFile: string,
  plantilla: string,
  negocios: number,
): { backup: string; tablas: number } => {
  // Con más de un negocio la migración automática no es posible: los datos
  // de negocios distintos pueden colisionar en las nuevas claves únicas
  // globales.
  if (negocios > 1) {
    throw new Error(
      `La base de datos tiene ${negocios} negocios y no puede migrarse automáticamente a una instalación de negocio único. Se conserva intacta.`,
    );
  }

  if (!plantilla || !fs.existsSync(plantilla)) {
    throw new Error(
      "No se encontró la base de datos de referencia necesaria para migrar el esquema. Reinstala la aplicación o ejecuta de nuevo la compilación.",
    );
  }

  // Vaciar el WAL para que la copia de seguridad y la lectura sean
  // consistentes.
  const conexion = new Database(dbFile);

  try {
    try {
      conexion.pragma("wal_checkpoint(TRUNCATE)");
    } catch {
      // La base puede no estar en modo WAL; no es un problema.
    }
  } finally {
    conexion.close();
  }

  const plantillaDb = new Database(plantilla, {
    readonly: true,
    fileMustExist: true,
  });

  let objetos: Array<{ type: string; name: string; sql: string }>;

  try {
    if (!plantillaEsNegocioUnico(plantillaDb)) {
      throw new Error(
        "La base de datos de referencia no usa el esquema de negocio único. Recompila la aplicación antes de migrar.",
      );
    }

    objetos = plantillaDb
      .prepare(
        "SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%'",
      )
      .all() as Array<{ type: string; name: string; sql: string }>;
  } finally {
    plantillaDb.close();
  }

  const tablas = objetos.filter((objeto) => objeto.type === "table");
  const indices = objetos.filter((objeto) => objeto.type === "index");

  const backup = `${dbFile}.backup-${marcaDeTiempo()}`;
  fs.copyFileSync(dbFile, backup);

  const rutaTemporal = `${dbFile}.migrando`;
  fs.rmSync(rutaTemporal, { force: true });

  const nueva = new Database(rutaTemporal);

  try {
    nueva.pragma("journal_mode = DELETE");
    nueva.pragma("foreign_keys = OFF");

    for (const tabla of tablas) {
      nueva.exec(tabla.sql);
    }

    nueva.prepare("ATTACH DATABASE ? AS viejo").run(dbFile);

    let copiadas = 0;

    try {
      for (const tabla of tablas) {
        if (!tablaExiste(nueva, tabla.name)) {
          continue;
        }

        const columnasViejas = columnas(nueva, tabla.name, "viejo");

        if (!columnasViejas.length) {
          continue;
        }

        const comunes = columnas(nueva, tabla.name).filter((columna) =>
          columnasViejas.includes(columna),
        );

        if (!comunes.length) {
          continue;
        }

        const lista = comunes.map(citar).join(", ");

        nueva
          .prepare(
            `INSERT INTO ${citar("main")}.${citar(tabla.name)} (${lista}) SELECT ${lista} FROM ${citar("viejo")}.${citar(tabla.name)}`,
          )
          .run();

        const original = contarFilas(nueva, tabla.name, "viejo");
        const copiado = contarFilas(nueva, tabla.name);

        if (original !== copiado) {
          throw new Error(
            `La tabla ${tabla.name} quedó incompleta (${copiado} de ${original} filas).`,
          );
        }

        copiadas += 1;
      }

      // Crear los índices después de copiar los datos es más rápido y
      // permite detectar duplicados que violen las nuevas claves únicas.
      for (const indice of indices) {
        nueva.exec(indice.sql);
      }
    } finally {
      nueva.exec("DETACH DATABASE viejo");
    }

    const violaciones = nueva.pragma("foreign_key_check") as unknown[];

    if (violaciones.length > 0) {
      throw new Error(
        "La base de datos migrada contiene referencias inválidas; se conserva la original.",
      );
    }

    const integridad = nueva.pragma("integrity_check", {
      simple: true,
    }) as string;

    if (integridad !== "ok") {
      throw new Error(
        `La base de datos migrada no superó la comprobación de integridad (${integridad}).`,
      );
    }

    nueva.close();

    fs.rmSync(dbFile, { force: true });
    fs.rmSync(`${dbFile}-wal`, { force: true });
    fs.rmSync(`${dbFile}-shm`, { force: true });
    fs.renameSync(rutaTemporal, dbFile);

    return { backup, tablas: copiadas };
  } catch (error) {
    try {
      nueva.close();
    } catch {
      // ya estaba cerrada
    }

    fs.rmSync(rutaTemporal, { force: true });

    throw error;
  }
};

const definicionColumna = (columna: InfoColumna) => {
  if (columna.notnull && columna.dflt_value === null) {
    throw new Error(
      `La columna ${columna.name} es obligatoria y no tiene valor por defecto; no puede agregarse automáticamente.`,
    );
  }

  return `${citar(columna.name)} ${columna.type || "TEXT"}${columna.notnull ? " NOT NULL" : ""}${
    columna.dflt_value !== null ? ` DEFAULT ${columna.dflt_value}` : ""
  }`;
};

/**
 * Agrega las tablas, columnas e índices que existen en la plantilla y aún
 * no están en la base de datos. No elimina nada: las columnas obsoletas se
 * eliminan en la reconstrucción de la v1.
 */
const sincronizarConPlantilla = (
  db: Database,
  plantilla: string | null,
): boolean => {
  if (!plantilla || !fs.existsSync(plantilla)) {
    throw new Error(
      "No se encontró la base de datos de referencia necesaria para actualizar el esquema. Reinstala la aplicación o ejecuta de nuevo la compilación.",
    );
  }

  const plantillaDb = new Database(plantilla, {
    readonly: true,
    fileMustExist: true,
  });

  let tablas: Array<{ sql: string; columnas: InfoColumna[] }>;
  let indices: Array<{ name: string; sql: string }>;

  try {
    const objetos = plantillaDb
      .prepare(
        "SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%'",
      )
      .all() as Array<{ type: string; name: string; sql: string }>;

    tablas = objetos
      .filter((objeto) => objeto.type === "table")
      .map((objeto) => ({
        sql: objeto.sql,
        columnas: infoColumnas(plantillaDb, objeto.name),
      }));

    indices = objetos
      .filter((objeto) => objeto.type === "index")
      .map((objeto) => ({ name: objeto.name, sql: objeto.sql }));
  } finally {
    plantillaDb.close();
  }

  let cambios = false;

  for (const tabla of tablas) {
    const nombre = tabla.sql.match(/^CREATE TABLE (?:IF NOT EXISTS )?"([^"]+)"/i);

    if (!nombre) continue;

    const tablaActual = nombre[1];

    if (!tablaExiste(db, tablaActual)) {
      db.exec(tabla.sql);
      cambios = true;
      continue;
    }

    const existentes = new Set(columnas(db, tablaActual));

    for (const columna of tabla.columnas) {
      if (existentes.has(columna.name)) continue;

      db.exec(
        `ALTER TABLE ${citar(tablaActual)} ADD COLUMN ${definicionColumna(columna)}`,
      );

      cambios = true;
    }
  }

  for (const indice of indices) {
    const existe = db
      .prepare("SELECT 1 FROM sqlite_master WHERE type = 'index' AND name = ?")
      .get(indice.name);

    if (existe) continue;

    db.exec(indice.sql);
    cambios = true;
  }

  return cambios;
};

/**
 * Migraciones incrementales posteriores a la v1. Cada entrada indica la
 * versión que deja instalada y devuelve si aplicó cambios.
 */
const migracionesIncrementales: Array<{
  version: number;
  aplicar: (db: Database, plantilla: string | null) => boolean;
}> = [
  {
    version: 2,
    aplicar: (db) => {
      if (columnas(db, "usuario").includes("sesion_version")) {
        return false;
      }

      db.exec(
        'ALTER TABLE "usuario" ADD COLUMN "sesion_version" INTEGER NOT NULL DEFAULT 0',
      );

      return true;
    },
  },
  {
    version: 3,
    aplicar: (db, plantilla) => sincronizarConPlantilla(db, plantilla),
  },
];

const aplicarMigracionesIncrementales = (
  db: Database,
  plantilla: string | null,
): boolean => {
  const versionActual = versionEsquema(db);

  let aplicada = false;

  for (const migracion of migracionesIncrementales) {
    if (versionActual >= migracion.version) {
      continue;
    }

    if (migracion.aplicar(db, plantilla)) {
      aplicada = true;
    }

    fijarVersionEsquema(db, migracion.version);
  }

  return aplicada;
};

export const migrarBaseDeDatos = (
  dbFile: string,
  plantilla: string | null,
): ResultadoMigracion => {
  if (!fs.existsSync(dbFile)) {
    return { migrada: false };
  }

  const inspeccion = inspeccionar(dbFile);

  if (!inspeccion.existeTablaUsuario) {
    return { migrada: false };
  }

  let backup: string | undefined;
  let tablas: number | undefined;
  let reconstruida = false;

  if (inspeccion.tieneNegocioId) {
    const resultado = reconstruirBaseDeDatos(
      dbFile,
      plantilla ?? "",
      inspeccion.negocios,
    );

    backup = resultado.backup;
    tablas = resultado.tablas;
    reconstruida = true;
  }

  const db = new Database(dbFile);

  try {
    // La reconstrucción parte de la plantilla actual, así que equivale a la
    // versión 1 del esquema. Si la base ya era de negocio único, se respeta
    // la versión que tenga registrada.
    if (reconstruida) {
      fijarVersionEsquema(db, Math.max(1, versionEsquema(db)));
    }

    const incrementales = aplicarMigracionesIncrementales(db, plantilla);

    if (versionEsquema(db) < VERSION_ESQUEMA) {
      fijarVersionEsquema(db, VERSION_ESQUEMA);
    }

    return {
      migrada: reconstruida || incrementales,
      backup,
      tablas,
    };
  } finally {
    db.close();
  }
};

/**
 * Se ejecuta al arrancar el backend, antes de que Prisma abra la base de
 * datos. Es idempotente: si el esquema ya está actualizado no hace nada.
 */
export const migrarBaseDeDatosSiEsNecesario = (): ResultadoMigracion => {
  const url = process.env.DATABASE_URL;

  if (!url) {
    return { migrada: false };
  }

  const resultado = migrarBaseDeDatos(
    rutaSqliteDesdeUrl(url),
    rutaPlantillaBaseDeDatos(),
  );

  if (resultado.migrada) {
    const detalle = resultado.tablas ? ` (${resultado.tablas} tablas)` : "";
    const copia = resultado.backup
      ? ` Copia de seguridad: ${resultado.backup}`
      : "";

    console.log(`Esquema de base de datos actualizado${detalle}.${copia}`);
  }

  return resultado;
};
