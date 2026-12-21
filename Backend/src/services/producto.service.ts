import { Prisma } from "../generated/prisma/client";
import { prisma } from "../config/database.js";

interface CrearProductoDTO {
  categoriaId: string;
  codigo: string;
  codigoBarras?: string;
  nombre: string;
  descripcion?: string;
  unidadMedida: string;
  precioCompra: number;
  precioVenta: number;
  stockMinimo?: number;
  stockMaximo?: number;
}

export interface ProductoPaginatedResult {
  data: Awaited<ReturnType<typeof prisma.producto.findMany>>;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ProductoBajoStock {
  id: string;
  codigo: string;
  nombre: string;
  categoriaId: string;
  categoria: {
    id: string;
    nombre: string;
  } | null;
  categoriaNombre: string | null;
  estado: string;
  unidadMedida: string;
  stockActual: number;
  stockMinimo: number;
  stockMaximo: number | null;
  sugeridoCompra: number;
}

export class ProductoService {
  // ========================================================
  // CREAR PRODUCTO
  // ========================================================

  async crear(data: CrearProductoDTO) {
    // =========================================
    // 1. VALIDAR CATEGORÍA
    // =========================================

    const categoria = await prisma.categoria.findFirst({
      where: {
        id: data.categoriaId,
        estado: "ACTIVO",
      },
    });

    if (!categoria) {
      throw new Error("La categoría no existe o está inactiva");
    }

    // =========================================
    // 2. VALIDAR CÓDIGO DUPLICADO
    // =========================================

    const productoExistente = await prisma.producto.findFirst({
      where: {
        codigo: data.codigo,
      },
    });

    if (productoExistente) {
      throw new Error("Ya existe un producto con ese código");
    }

    // =========================================
    // 3. CREAR PRODUCTO
    // =========================================

    return prisma.producto.create({
      data: {
        categoriaId: data.categoriaId,

        codigo: data.codigo,

        codigoBarras: data.codigoBarras,

        nombre: data.nombre,

        descripcion: data.descripcion,

        unidadMedida: data.unidadMedida,

        precioCompra: data.precioCompra,

        precioVenta: data.precioVenta,

        stockActual: 0,

        stockMinimo: data.stockMinimo ?? 0,

        stockMaximo: data.stockMaximo,
      },
    });
  }

  // ========================================================
  // OBTENER TODOS (con paginación y búsqueda)
  // ========================================================

  async obtenerTodos(
    filtros: {
      q?: string;
      categoriaId?: string;
      estado?: "ACTIVO" | "INACTIVO";
      page?: number;
      limit?: number;
      sortBy?: string;
      sortDir?: "asc" | "desc";
    } = {},
  ): Promise<ProductoPaginatedResult> {
    const {
      q,
      categoriaId,
      estado,
      page = 1,
      limit = 20,
      sortBy = "nombre",
      sortDir = "asc",
    } = filtros;

    const where: Record<string, unknown> = {};

    if (q) {
      where.OR = [
        { nombre: { contains: q, mode: "insensitive" } },
        { codigo: { contains: q, mode: "insensitive" } },
        { codigoBarras: { contains: q, mode: "insensitive" } },
      ];
    }

    if (categoriaId) {
      where.categoriaId = categoriaId;
    }

    if (estado) {
      where.estado = estado;
    }

    const [data, total] = await prisma.$transaction([
      prisma.producto.findMany({
        where,
        include: {
          categoria: true,
        },
        orderBy: {
          [sortBy]: sortDir,
        },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.producto.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return { data, total, page, limit, totalPages };
  }

  // ========================================================
  // PRODUCTOS BAJO STOCK (para reposición)
  // ========================================================

  async obtenerBajoStock(): Promise<ProductoBajoStock[]> {
    const productos = await prisma.producto.findMany({
      where: {
        estado: "ACTIVO",
        stockActual: {
          lte: prisma.producto.fields.stockMinimo,
        },
      },
      include: {
        categoria: {
          select: {
            id: true,
            nombre: true,
          },
        },
      },
      orderBy: {
        nombre: "asc",
      },
    });

    return productos.map((p) => {
      const stockActual = Number(p.stockActual);
      const stockMinimo = Number(p.stockMinimo);
      const stockMaximo = p.stockMaximo ? Number(p.stockMaximo) : null;

      // Decisión de reposición:
      // - Si hay stock máximo definido y > 0: sugerir hasta llegar al máximo.
      // - Si no hay máximo: sugerir hasta llegar al mínimo.
      let sugeridoCompra = 0;

      if (stockMaximo !== null && stockMaximo > 0) {
        sugeridoCompra = Math.max(0, stockMaximo - stockActual);
      } else if (stockMinimo > stockActual) {
        sugeridoCompra = stockMinimo - stockActual;
      }

      return {
        id: p.id,
        codigo: p.codigo,
        nombre: p.nombre,
        categoriaId: p.categoriaId,
        categoria: p.categoria
          ? { id: p.categoria.id, nombre: p.categoria.nombre }
          : null,
        categoriaNombre: p.categoria?.nombre ?? null,
        estado: p.estado,
        unidadMedida: p.unidadMedida,
        stockActual,
        stockMinimo,
        stockMaximo,
        sugeridoCompra,
      };
    });
  }

  // ========================================================
  // OBTENER POR ID
  // ========================================================

  async obtenerPorId(id: string) {
    return prisma.producto.findFirst({
      where: {
        id,
        estado: "ACTIVO",
      },
      include: {
        categoria: true,
      },
    });
  }

  // ========================================================
  // ACTUALIZAR
  // ========================================================

  async actualizar(id: string, data: Partial<CrearProductoDTO>) {
    // =========================================
    // 1. BUSCAR PRODUCTO
    // =========================================

    const producto = await prisma.producto.findFirst({
      where: {
        id,
      },
    });

    if (!producto) {
      throw new Error("Producto no encontrado");
    }

    // =========================================
    // 2. VALIDAR CATEGORÍA SI VIENE
    // =========================================

    if (data.categoriaId) {
      const categoria = await prisma.categoria.findFirst({
        where: {
          id: data.categoriaId,
          estado: "ACTIVO",
        },
      });

      if (!categoria) {
        throw new Error("La categoría no existe o está inactiva");
      }
    }

    // =========================================
    // 3. VALIDAR CÓDIGO SI VIENE
    // =========================================

    if (data.codigo && data.codigo !== producto.codigo) {
      const productoExistente = await prisma.producto.findFirst({
        where: {
          codigo: data.codigo,
          NOT: {
            id,
          },
        },
      });

      if (productoExistente) {
        throw new Error("Ya existe otro producto con ese código");
      }
    }

    // =========================================
    // 4. ACTUALIZAR
    // =========================================

    return prisma.producto.update({
      where: {
        id,
      },

      data: {
        categoriaId: data.categoriaId,
        codigo: data.codigo,
        codigoBarras: data.codigoBarras,
        nombre: data.nombre,
        descripcion: data.descripcion,
        unidadMedida: data.unidadMedida,
        precioCompra: data.precioCompra,
        precioVenta: data.precioVenta,
        stockMinimo: data.stockMinimo,
        stockMaximo: data.stockMaximo,
      },
    });
  }

  // ========================================================
  // REACTIVAR PRODUCTO
  // ========================================================

  async reactivar(id: string) {
    // =========================================
    // 1. BUSCAR PRODUCTO
    // =========================================

    const producto = await prisma.producto.findFirst({
      where: {
        id,
      },
    });

    if (!producto) {
      throw new Error("Producto no encontrado");
    }

    if (producto.estado === "ACTIVO") {
      return producto;
    }

    // =========================================
    // 2. VALIDAR QUE SU CATEGORÍA ESTÉ ACTIVA
    // =========================================

    const categoria = await prisma.categoria.findFirst({
      where: {
        id: producto.categoriaId,
        estado: "ACTIVO",
      },
    });

    if (!categoria) {
      throw new Error(
        "No se puede reactivar el producto porque su categoría está inactiva",
      );
    }

    // =========================================
    // 3. REACTIVAR
    // =========================================

    return prisma.producto.update({
      where: {
        id,
      },

      data: {
        estado: "ACTIVO",
      },
    });
  }

  // ========================================================
  // ELIMINAR
  // ========================================================

  async eliminar(id: string) {
    // =========================================
    // 1. BUSCAR PRODUCTO
    // =========================================

    const producto = await prisma.producto.findFirst({
      where: {
        id,
      },
    });

    if (!producto) {
      throw new Error("Producto no encontrado");
    }

    // =========================================
    // 2. SI ESTÁ ACTIVO, SOLO SE INACTIVA
    // =========================================

    if (producto.estado !== "INACTIVO") {
      return prisma.producto.update({
        where: {
          id,
        },

        data: {
          estado: "INACTIVO",
        },
      });
    }

    // =========================================
    // 3. SI YA ESTÁ INACTIVO, ELIMINAR DEFINITIVAMENTE
    // =========================================

    const [
      ventas,
      entradas,
      salidas,
      ajustes,
      movimientos,
    ] = await Promise.all([
      prisma.detalle_venta.count({ where: { productoId: id } }),
      prisma.detalle_entrada.count({ where: { productoId: id } }),
      prisma.detalle_salida.count({ where: { productoId: id } }),
      prisma.detalle_ajuste.count({ where: { productoId: id } }),
      prisma.movimiento_inventario.count({ where: { productoId: id } }),
    ]);

    if (ventas + entradas + salidas + ajustes + movimientos > 0) {
      throw new Error(
        "No se puede eliminar definitivamente el producto porque tiene ventas, entradas, salidas, ajustes o movimientos asociados",
      );
    }

    return prisma.producto.delete({
      where: {
        id,
      },
    });
  }
}
