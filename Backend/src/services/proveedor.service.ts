import { prisma } from "../config/database.js";

interface CrearProveedorDTO {
  nombre: string;
  telefono?: string;
  direccion?: string;
  email?: string;
  identificacion?: string;
  observaciones?: string;
}

interface ActualizarProveedorDTO {
  nombre?: string;
  telefono?: string;
  direccion?: string;
  email?: string;
  identificacion?: string;
  observaciones?: string;
}

export class ProveedorService {
  // ========================================================
  // CREAR PROVEEDOR
  // ========================================================

  async crear(data: CrearProveedorDTO) {
    return prisma.proveedor.create({
      data: {
        nombre: data.nombre,

        telefono: data.telefono,

        direccion: data.direccion,

        email: data.email,

        identificacion: data.identificacion,

        observaciones: data.observaciones,
      },
    });
  }

  // ========================================================
  // OBTENER TODOS
  // ========================================================

  async obtenerTodos() {
    return prisma.proveedor.findMany({
      where: {
        estado: "ACTIVO",
      },

      include: {
        _count: {
          select: {
            entradas: true,
          },
        },
      },

      orderBy: {
        nombre: "asc",
      },
    });
  }

  // ========================================================
  // OBTENER POR ID
  // ========================================================

  async obtenerPorId(id: string) {
    return prisma.proveedor.findFirst({
      where: {
        id,
      },

      include: {
        _count: {
          select: {
            entradas: true,
          },
        },
      },
    });
  }

  // ========================================================
  // ACTUALIZAR
  // ========================================================

  async actualizar(id: string, data: ActualizarProveedorDTO) {
    // =========================================
    // 1. BUSCAR PROVEEDOR
    // =========================================

    const proveedor = await prisma.proveedor.findFirst({
      where: {
        id,
      },
    });

    if (!proveedor) {
      throw new Error("El proveedor no existe");
    }

    // =========================================
    // 2. ACTUALIZAR
    // =========================================

    return prisma.proveedor.update({
      where: {
        id,
      },

      data: {
        nombre: data.nombre,

        telefono: data.telefono,

        direccion: data.direccion,

        email: data.email,

        identificacion: data.identificacion,

        observaciones: data.observaciones,
      },
    });
  }

  // ========================================================
  // ELIMINAR
  // ========================================================

  async eliminar(id: string) {
    // =========================================
    // 1. BUSCAR PROVEEDOR
    // =========================================

    const proveedor = await prisma.proveedor.findFirst({
      where: {
        id,
      },
    });

    if (!proveedor) {
      throw new Error("El proveedor no existe");
    }

    // =========================================
    // 2. ELIMINACIÓN LÓGICA
    // =========================================

    return prisma.proveedor.update({
      where: {
        id,
      },

      data: {
        estado: "INACTIVO",
      },
    });
  }
}
