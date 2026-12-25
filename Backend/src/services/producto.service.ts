import { randomUUID } from "crypto";
import { Prisma } from "../generated/prisma/client";
import { prisma } from "../config/database.js";

interface CrearProductoDTO {
  categoriaId: string;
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

export type TipoBloqueoEliminacion =
  | "ventas"
  | "entradas"
  | "salidas"
  | "ajustes"
  | "movimientos";

export interface BloqueoEliminacionProducto {
  tipo: TipoBloqueoEliminacion;
  etiqueta: string;
  cantidad: number;
}

/**
 * Error de negocio al intentar eliminar definitivamente un producto
 * que tiene registros asociados. Transporta el detalle por tipo para
 * que el cliente pueda enlazar directamente a cada sección.
 */
export class ProductoConMovimientosError extends Error {
  readonly bloqueos: BloqueoEliminacionProducto[];

  constructor(bloqueos: BloqueoEliminacionProducto[]) {
    super(
      `No se puede eliminar definitivamente el producto porque tiene ${bloqueos
        .map(
          (b) =>
            `${b.cantidad} ${b.cantidad === 1 ? b.etiqueta.replace(/s$/, "") : b.etiqueta}`,
        )
        .join(", ")} asociado(s)`,
    );
    this.name = "ProductoConMovimientosError";
    this.bloqueos = bloqueos;
  }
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
    // 2. CREAR PRODUCTO
    // =========================================

    return prisma.producto.create({
      data: {
        categoriaId: data.categoriaId,

        // El código es interno y ya no se solicita al usuario.
        codigo: `PRD-${randomUUID()}`,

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
        { nombre: { contains: q } },
        { codigo: { contains: q } },
        { codigoBarras: { contains: q } },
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
    // 3. ACTUALIZAR
    // =========================================

    return prisma.producto.update({
      where: {
        id,
      },

      data: {
        categoriaId: data.categoriaId,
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

  // ¿El documento referenciado por un movimiento está anulado?
  private async referenciaEstaAnulada(
    referenciaTipo: string,
    referenciaId: string,
  ): Promise<boolean> {
    switch (referenciaTipo) {
      case "VENTA": {
        const doc = await prisma.venta.findUnique({
          where: { id: referenciaId },
          select: { estado: true },
        });
        return doc?.estado === "ANULADA";
      }
      case "ENTRADA": {
        const doc = await prisma.entrada_inventario.findUnique({
          where: { id: referenciaId },
          select: { estado: true },
        });
        return doc?.estado === "ANULADA";
      }
      case "SALIDA": {
        const doc = await prisma.salida_inventario.findUnique({
          where: { id: referenciaId },
          select: { estado: true },
        });
        return doc?.estado === "ANULADA";
      }
      case "AJUSTE": {
        const doc = await prisma.ajuste_inventario.findUnique({
          where: { id: referenciaId },
          select: { estado: true },
        });
        return doc?.estado === "ANULADA";
      }
      default:
        return false;
    }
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

    // Solo bloquean los documentos NO anulados: una entrada/venta/salida
    // anulada ya no forma parte del historial válido y no debe impedir
    // el borrado definitivo. Sus líneas y movimientos de reverso se
    // eliminan junto con el producto en la limpieza de abajo.
    const [ventas, entradas, salidas, ajustes] = await Promise.all([
      prisma.detalle_venta.count({
        where: { productoId: id, venta: { estado: { not: "ANULADA" } } },
      }),
      prisma.detalle_entrada.count({
        where: { productoId: id, entrada: { estado: { not: "ANULADA" } } },
      }),
      prisma.detalle_salida.count({
        where: { productoId: id, salida: { estado: { not: "ANULADA" } } },
      }),
      prisma.detalle_ajuste.count({
        where: { productoId: id, ajuste: { estado: { not: "ANULADA" } } },
      }),
    ]);

    // Movimientos: cuentan solo si su documento de referencia (venta,
    // entrada, salida o ajuste) no está anulado. Los generados por una
    // anulación (p. ej. el reverso de una entrada anulada) no bloquean.
    const movimientosProducto =
      await prisma.movimiento_inventario.findMany({
        where: { productoId: id },
        select: { referenciaTipo: true, referenciaId: true },
      });

    let movimientos = 0;
    for (const mov of movimientosProducto) {
      const anulado = await this.referenciaEstaAnulada(
        mov.referenciaTipo,
        mov.referenciaId,
      );
      if (!anulado) movimientos++;
    }

    const conteos: Array<{
      tipo: TipoBloqueoEliminacion;
      etiqueta: string;
      cantidad: number;
    }> = [
      { tipo: "ventas", etiqueta: "ventas", cantidad: ventas },
      { tipo: "entradas", etiqueta: "entradas", cantidad: entradas },
      { tipo: "salidas", etiqueta: "salidas", cantidad: salidas },
      { tipo: "ajustes", etiqueta: "ajustes", cantidad: ajustes },
      { tipo: "movimientos", etiqueta: "movimientos", cantidad: movimientos },
    ];
    const bloqueos: BloqueoEliminacionProducto[] =
      conteos.filter((b) => b.cantidad > 0);

    if (bloqueos.length > 0) {
      throw new ProductoConMovimientosError(bloqueos);
    }

    // Sin bloqueos: a estas alturas solo quedan líneas de documentos
    // anulados y sus movimientos de reverso. Se eliminan junto con el
    // producto (si no, las FK impedirían el borrado); los documentos
    // anulados conservan su cabecera, solo pierden esta línea.
    await prisma.$transaction([
      prisma.detalle_venta.deleteMany({ where: { productoId: id } }),
      prisma.detalle_entrada.deleteMany({ where: { productoId: id } }),
      prisma.detalle_salida.deleteMany({ where: { productoId: id } }),
      prisma.detalle_ajuste.deleteMany({ where: { productoId: id } }),
      prisma.movimiento_inventario.deleteMany({ where: { productoId: id } }),
      prisma.producto.delete({ where: { id } }),
    ]);

    return producto;
  }
}
