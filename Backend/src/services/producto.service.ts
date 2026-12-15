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
  // OBTENER TODOS
  // ========================================================

  async obtenerTodos() {
    return prisma.producto.findMany({
      include: {
        categoria: true,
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
    // 2. ELIMINAR LÓGICAMENTE
    // =========================================

    return prisma.producto.update({
      where: {
        id,
      },

      data: {
        estado: "INACTIVO",
      },
    });
  }
}
