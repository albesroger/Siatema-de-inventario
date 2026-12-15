import { prisma } from "../config/database.js";

interface CrearCategoriaDTO {
  nombre: string;
  descripcion?: string;
}

interface ActualizarCategoriaDTO {
  nombre?: string;
  descripcion?: string;
}

export class CategoriaService {
  // ========================================================
  // CREAR CATEGORÍA
  // ========================================================

  async crear(data: CrearCategoriaDTO) {
    // =========================================
    // 1. VALIDAR NOMBRE DUPLICADO
    // =========================================

    const categoriaExistente = await prisma.categoria.findFirst({
      where: {
        nombre: data.nombre,
        estado: "ACTIVO",
      },
    });

    if (categoriaExistente) {
      throw new Error("Ya existe una categoría con ese nombre");
    }

    // =========================================
    // 2. CREAR CATEGORÍA
    // =========================================

    return prisma.categoria.create({
      data: {
        nombre: data.nombre,
        descripcion: data.descripcion,
        estado: "ACTIVO",
      },
    });
  }

  // ========================================================
  // OBTENER TODAS
  // ========================================================

  async obtenerTodos() {
    return prisma.categoria.findMany({
      where: {
        estado: "ACTIVO",
      },

      include: {
        _count: {
          select: {
            productos: true,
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
    return prisma.categoria.findFirst({
      where: {
        id,
        estado: "ACTIVO",
      },

      include: {
        _count: {
          select: {
            productos: true,
          },
        },
      },
    });
  }

  // ========================================================
  // ACTUALIZAR
  // ========================================================

  async actualizar(id: string, data: ActualizarCategoriaDTO) {
    // =========================================
    // 1. BUSCAR CATEGORÍA ACTIVA
    // =========================================

    const categoria = await prisma.categoria.findFirst({
      where: {
        id,
        estado: "ACTIVO",
      },
    });

    if (!categoria) {
      throw new Error("La categoría no existe");
    }

    // =========================================
    // 2. VALIDAR NOMBRE DUPLICADO
    // =========================================

    if (data.nombre && data.nombre !== categoria.nombre) {
      const categoriaExistente = await prisma.categoria.findFirst({
        where: {
          nombre: data.nombre,
          estado: "ACTIVO",
          NOT: {
            id,
          },
        },
      });

      if (categoriaExistente) {
        throw new Error("Ya existe una categoría con ese nombre");
      }
    }

    // =========================================
    // 3. ACTUALIZAR
    // =========================================

    return prisma.categoria.update({
      where: {
        id,
      },

      data: {
        nombre: data.nombre,
        descripcion: data.descripcion,
      },
    });
  }

  // ========================================================
  // ELIMINAR
  // ========================================================

  async eliminar(id: string) {
    // =========================================
    // 1. BUSCAR CATEGORÍA ACTIVA
    // =========================================

    const categoria = await prisma.categoria.findFirst({
      where: {
        id,
        estado: "ACTIVO",
      },
    });

    if (!categoria) {
      throw new Error("La categoría no existe");
    }

    // =========================================
    // 2. VERIFICAR PRODUCTOS ACTIVOS
    // =========================================

    const cantidadProductos = await prisma.producto.count({
      where: {
        categoriaId: id,
        estado: "ACTIVO",
      },
    });

    if (cantidadProductos > 0) {
      throw new Error(
        "No se puede eliminar la categoría porque tiene productos asociados",
      );
    }

    // =========================================
    // 3. ELIMINACIÓN LÓGICA
    // =========================================

    return prisma.categoria.update({
      where: {
        id,
      },

      data: {
        estado: "INACTIVO",
      },
    });
  }
}
