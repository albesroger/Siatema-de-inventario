import "dotenv/config";
import app from "./app.js";
import { prisma, configurarSqlite } from "./config/database.js";
import { asegurarDispositivoPorDefecto } from "./bootstrap.js";
import { crearBackup, detenerBackups, iniciarBackups } from "./services/backup.service.js";

const PORT = Number(process.env.PORT) || 3000;
// En escritorio la API solo debe ser accesible desde el propio equipo.
const HOST = process.env.HOST || "127.0.0.1";

const iniciar = async () => {
  try {
    await prisma.$connect();
    await configurarSqlite();
    await asegurarDispositivoPorDefecto();
  } catch (error) {
    console.error("Error al inicializar la base de datos:", error);
  }

  try {
    await iniciarBackups();
  } catch (error) {
    console.error("No se pudo iniciar el servicio de copias de seguridad:", error);
  }

  const server = app.listen(PORT, HOST, () => {
    console.log(`Servidor ejecutándose en http://${HOST}:${PORT}`);
  });

  server.on("error", (error) => {
    console.error("Error del servidor HTTP:", error);
    process.exit(1);
  });

  const apagar = async (senal: string) => {
    console.log(`Cerrando servidor (${senal})...`);

    detenerBackups();

    server.close(async () => {
      try {
        // Última copia al cerrar, si se puede.
        await crearBackup();
      } catch (error) {
        console.error("No se pudo crear la copia de cierre:", error);
      }

      await prisma.$disconnect();
      process.exit(0);
    });

    // Si alguna conexión no se cierra, forzamos la salida.
    setTimeout(() => process.exit(0), 5000).unref();
  };

  process.once("SIGINT", () => void apagar("SIGINT"));
  process.once("SIGTERM", () => void apagar("SIGTERM"));
};

void iniciar();
