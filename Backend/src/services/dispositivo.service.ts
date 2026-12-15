import { prisma } from "../config/database.js";

interface CrearDispositivoDTO {
  nombre: string;
  identificador: string;
  tipo: "DESKTOP" | "LAPTOP" | "TABLET";
  estado?: "ACTIVO" | "BLOQUEADO";
}

interface ActualizarDispositivoDTO {
  nombre?: string;
  identificador?: string;
  tipo?: "DESKTOP" | "LAPTOP" | "TABLET";
  estado?: "ACTIVO" | "BLOQUEADO";
}

export class DispositivoService {
  async crear(data: CrearDispositivoDTO) {
    return prisma.dispositivo.create({
      data: {
        nombre: data.nombre,
        identificador: data.identificador,
        tipo: data.tipo,
        estado: data.estado ?? "ACTIVO",
      },
    });
  }

  async obtenerTodos() {
    return prisma.dispositivo.findMany({
      orderBy: { nombre: "asc" },
    });
  }

  async obtenerPorId(id: string) {
    return prisma.dispositivo.findFirst({
      where: { id },
    });
  }

  async actualizar(id: string, data: ActualizarDispositivoDTO) {
    const dispositivo = await prisma.dispositivo.findFirst({
      where: { id },
    });

    if (!dispositivo) {
      throw new Error("El dispositivo no existe");
    }

    return prisma.dispositivo.update({
      where: { id },
      data: {
        nombre: data.nombre,
        identificador: data.identificador,
        tipo: data.tipo,
        estado: data.estado,
      },
    });
  }

  async eliminar(id: string) {
    const dispositivo = await prisma.dispositivo.findFirst({
      where: { id },
    });

    if (!dispositivo) {
      throw new Error("El dispositivo no existe");
    }

    return prisma.dispositivo.update({
      where: { id },
      data: { estado: "BLOQUEADO" },
    });
  }
}
