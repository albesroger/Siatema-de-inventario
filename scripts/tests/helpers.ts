import { cpSync, mkdtempSync, rmSync, sync as _sync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawn, ChildProcess } from "node:child_process";
import { strict as assert } from "node:assert";

const BACKEND = join(process.cwd(), "Backend");
const TEMPLATE_DB = join(BACKEND, "db", "inventario.db");

/**
 * Puerto base para pruebas; se incrementa para evitar colisiones.
 */
let nextPort = 3950;

export function testPort(): number {
  return nextPort++;
}

/**
 * Levanta el backend Express contra una copia fresca de la plantilla de BD,
 * ejecuta el seed para crear un administrador y devuelve utilidades de
 * petición y una función para detener el servidor.
 *
 * Las peticiones usan `fetch` con el token Bearer cuando se provee.
 */
export async function startTestBackend(opts: {
  seedPassword?: string;
} = {}) {
  const dir = mkdtempSync(join(tmpdir(), "sit-test-"));
  const dbFile = join(dir, "test.db");
  cpSync(TEMPLATE_DB, dbFile);

  const port = testPort();
  const env = {
    ...process.env,
    DATABASE_URL: `file:${dbFile}`,
    PORT: String(port),
    HOST: "127.0.0.1",
    NODE_ENV: "test",
    SEED_ADMIN_PASSWORD: opts.seedPassword ?? "Test1234",
  };

  // Seed: crea el administrador para poder loguearse.
  const seed = spawn("npx", ["tsx", "prisma/seed.ts"], {
    cwd: BACKEND,
    env,
    stdio: "pipe",
  });

  const seedOut: string[] = [];
  seed.stdout.on("data", (d) => seedOut.push(d.toString()));
  seed.stderr.on("data", (d) => seedOut.push(d.toString()));

  await new Promise<void>((resolve, reject) => {
    seed.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`seed falló (${code}): ${seedOut.join("")}`));
    });
    seed.on("error", reject);
  });

  const server = spawn("node", ["dist/server.js"], {
    cwd: BACKEND,
    env,
    stdio: "pipe",
  });

  const serverErr: string[] = [];
  server.stderr.on("data", (d) => serverErr.push(d.toString()));
  server.on("error", (err) => {
    throw new Error(`No se pudo levantar el servidor: ${err.message}`);
  });

  const base = `http://127.0.0.1:${port}/api`;

  // Espera a que el servidor responda.
  let lastErr: unknown;
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(`${base}/health`);
      if (res.ok) break;
    } catch (e) {
      lastErr = e;
    }
    await new Promise((r) => setTimeout(r, 200));
  }

  async function req(
    method: string,
    path: string,
    body?: unknown,
    token?: string,
  ): Promise<{ status: number; data: unknown }> {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (token) headers["Authorization"] = `Bearer ${token}`;

    const res = await fetch(`${base}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    let data: unknown;
    try {
      data = await res.json();
    } catch {
      data = await res.text();
    }

    return { status: res.status, data };
  }

  function stop() {
    server.kill("SIGTERM");
    rmSync(dir, { recursive: true, force: true });
  }

  return { port, base, req, stop, dbFile, server };
}

/**
 * Asume que `fn` lanza si algo falla. Devuelve un mensaje legible.
 */
export function check(name: string, cond: boolean, extra?: unknown) {
  if (!cond) {
    throw new Error(`FALLO: ${name} ${extra !== undefined ? JSON.stringify(extra) : ""}`);
  }
  // eslint-disable-next-line no-console
  console.log(`OK   ${name}`);
}
