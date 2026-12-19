import { Prisma } from "../generated/prisma/client";
import { prisma } from "../config/database.js";
import { transaccionSerializada } from "../utils/transaccion.js";

interface DetalleEntradaDTO {
  productoId: string;
  cantidad: number;
  costoUnitario: number;
  descuento: number;
}

interface CrearEntradaDTO {
  proveedorId?: string;
  dispositivoId: string;
  numeroDocumento?: string;
  descuento: number;
  observaciones?: string;
  detalles: DetalleEntradaDTO[];
}

export interface EntradaPaginatedResult {
  data: Awaited<ReturnType<typeof prisma.entrada_inventario.findMany>>;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export class EntradaService {
  async crear(data: CrearEntradaDTO, usuarioId: string) {
    return transaccionSerializada(async (tx) => {
      // =========================================
      // 1. VALIDAR USUARIO
      // =========================================

      const usuario = await tx.usuario.findFirst({
        where: {
          id: usuarioId,
          estado: "ACTIVO",
        },
      });

      if (!usuario) {
        throw new Error("El usuario no existe o está inactivo");
      }

      // =========================================
      // 2. VALIDAR DISPOSITIVO
      // =========================================

      const dispositivo = await tx.dispositivo.findFirst({
        where: {
          id: data.dispositivoId,
          estado: "ACTIVO",
        },
      });

      if (!dispositivo) {
        throw new Error("El dispositivo no existe o está inactivo");
      }

      // =========================================
      // 3. VALIDAR PROVEEDOR
      // =========================================

      if (data.proveedorId) {
        const proveedor = await tx.proveedor.findFirst({
          where: {
            id: data.proveedorId,
            estado: "ACTIVO",
          },
        });

        if (!proveedor) {
          throw new Error("El proveedor no existe o está inactivo");
        }
      }

      // =========================================
      // 4. GENERAR NÚMERO DE ENTRADA
      // =========================================

      const ultimaEntrada = await tx.entrada_inventario.findFirst({
        orderBy: {
          numero: "desc",
        },
      });

      const numero = ultimaEntrada
        ? ultimaEntrada.numero + BigInt(1)
        : BigInt(1);

      // =========================================
      // 5. VALIDAR PRODUCTOS
      // =========================================

      const productoIds = data.detalles.map((detalle) => detalle.productoId);

      const productos = await tx.producto.findMany({
        where: {
          id: {
            in: productoIds,
          },
          estado: "ACTIVO",
        },
      });

      if (productos.length !== new Set(productoIds).size) {
        throw new Error("Uno o más productos no existen o están inactivos");
      }

      // =========================================
      // 6. CALCULAR TOTALES
      // =========================================

      let subtotal = new Prisma.Decimal(0);

      const detallesCalculados = data.detalles.map((detalle) => {
        const subtotalDetalle = new Prisma.Decimal(detalle.cantidad)
          .mul(detalle.costoUnitario)
          .sub(detalle.descuento);

        if (subtotalDetalle.lessThan(0)) {
          throw new Error(
            "El descuento de un detalle no puede superar su subtotal",
          );
        }

        subtotal = subtotal.add(subtotalDetalle);

        return {
          ...detalle,
          subtotal: subtotalDetalle,
        };
      });

      const descuentoGeneral = new Prisma.Decimal(data.descuento);

      const total = subtotal.sub(descuentoGeneral);

      if (total.lessThan(0)) {
        throw new Error("El descuento general no puede superar el subtotal");
      }

      // =========================================
      // 7. CREAR ENTRADA
      // =========================================

      const entrada = await tx.entrada_inventario.create({
        data: {
          proveedorId: data.proveedorId,
          usuarioId,
          dispositivoId: data.dispositivoId,

          numero,

          numeroDocumento: data.numeroDocumento,

          subtotal,
          descuento: descuentoGeneral,
          total,

          observaciones: data.observaciones,

          estado: "COMPLETADA",
        },
      });

      // =========================================
      // 8. PROCESAR CADA PRODUCTO
      // =========================================

      for (const detalle of detallesCalculados) {
        const producto = await tx.producto.findUnique({
          where: {
            id: detalle.productoId,
          },
        });

        if (!producto) {
          throw new Error(`Producto ${detalle.productoId} no encontrado`);
        }

        const cantidad = new Prisma.Decimal(detalle.cantidad);

        const stockAnterior = producto.stockActual;

        const stockPosterior = stockAnterior.add(cantidad);

        // =====================================
        // 9. CREAR DETALLE
        // =====================================

        await tx.detalle_entrada.create({
          data: {
            entradaId: entrada.id,
            productoId: detalle.productoId,

            cantidad,

            costoUnitario: detalle.costoUnitario,

            descuento: detalle.descuento,

            subtotal: detalle.subtotal,
          },
        });

        // =====================================
        // 10. ACTUALIZAR STOCK (atómico)
        // =====================================

        await tx.producto.update({
          where: {
            id: detalle.productoId,
          },
          data: {
            stockActual: { increment: cantidad },
            precioCompra: detalle.costoUnitario,
          },
        });

        // =====================================
        // 11. REGISTRAR MOVIMIENTO
        // =====================================

        await tx.movimiento_inventario.create({
          data: {
            productoId: detalle.productoId,

            usuarioId,

            dispositivoId: data.dispositivoId,

            tipo: "ENTRADA",

            cantidad: detalle.cantidad,

            stockAnterior,
            stockPosterior,

            referenciaTipo: "ENTRADA",

            referenciaId: entrada.id,

            motivo: "Entrada de inventario",
          },
        });
      }

      // =========================================
      // 12. DEVOLVER ENTRADA COMPLETA
      // =========================================

      return tx.entrada_inventario.findUnique({
        where: {
          id: entrada.id,
        },
        include: {
          proveedor: true,

          detalles: {
            include: {
              producto: true,
            },
          },
        },
      });
    });
  }

  async listar(
    filtros: {
      q?: string;
      estado?: string;
      fechaInicio?: string;
      fechaFin?: string;
      page?: number;
      limit?: number;
      sortBy?: string;
      sortDir?: "asc" | "desc";
    } = {},
  ): Promise<EntradaPaginatedResult> {
    const {
      q,
      estado,
      fechaInicio,
      fechaFin,
      page = 1,
      limit = 20,
      sortBy = "createdAt",
      sortDir = "desc",
    } = filtros;

    const where: Prisma.entrada_inventarioWhereInput = {};

    if (q) {
      where.OR = [
        {
          proveedor: {
            nombre: { contains: q, mode: "insensitive" as any },
          },
        } as any,
        {
          numeroDocumento: { contains: q, mode: "insensitive" as any },
        } as any,
        {
          usuario: {
            nombre: { contains: q, mode: "insensitive" as any },
          },
        } as any,
        {
          detalles: {
            producto: {
              nombre: { contains: q, mode: "insensitive" as any },
            },
          },
        } as any,
      ];
    }

    if (estado) {
      where.estado = estado;
    }

    if (fechaInicio || fechaFin) {
      where.createdAt = {};

      if (fechaInicio) {
        where.createdAt.gte = new Date(fechaInicio);
      }

      if (fechaFin) {
        where.createdAt.lte = new Date(fechaFin);
      }
    }

    const [data, total] = await prisma.$transaction([
      prisma.entrada_inventario.findMany({
        where,
        orderBy: {
          [sortBy]: sortDir,
        },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          proveedor: {
            select: {
              id: true,
              nombre: true,
              telefono: true,
            },
          },
          detalles: {
            include: {
              producto: {
                select: {
                  id: true,
                  codigo: true,
                  nombre: true,
                },
              },
            },
          },
        },
      }),
      prisma.entrada_inventario.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return { data, total, page, limit, totalPages };
  }

  async obtenerPorId(id: string) {
    const entrada = await prisma.entrada_inventario.findFirst({
      where: {
        id,
      },
      include: {
        proveedor: {
          select: {
            id: true,
            nombre: true,
            telefono: true,
            email: true,
          },
        },
        usuario: {
          select: {
            id: true,
            nombre: true,
            username: true,
          },
        },
        dispositivo: {
          select: {
            id: true,
            nombre: true,
            identificador: true,
          },
        },
        detalles: {
          include: {
            producto: {
              select: {
                id: true,
                codigo: true,
                codigoBarras: true,
                nombre: true,
                unidadMedida: true,
              },
            },
          },
        },
      },
    });

    if (!entrada) {
      throw new Error("La entrada no existe");
    }

    return entrada;
  }

  async anular(entradaId: string, usuarioId: string, dispositivoId: string) {
    return transaccionSerializada(async (tx) => {
      // =========================================
      // 1. BUSCAR LA ENTRADA
      // =========================================

      const entrada = await tx.entrada_inventario.findFirst({
        where: {
          id: entradaId,
        },
        include: {
          detalles: true,
        },
      });

      if (!entrada) {
        throw new Error("La entrada no existe");
      }

      // =========================================
      // 2. VALIDAR ESTADO
      // =========================================

      if (entrada.estado !== "COMPLETADA") {
        throw new Error("La entrada ya está anulada");
      }

      // =========================================
      // 3. VALIDAR USUARIO
      // =========================================

      const usuario = await tx.usuario.findFirst({
        where: {
          id: usuarioId,
          estado: "ACTIVO",
        },
      });

      if (!usuario) {
        throw new Error("El usuario no existe o está inactivo");
      }

      // =========================================
      // 4. VALIDAR DISPOSITIVO
      // =========================================

      const dispositivo = await tx.dispositivo.findFirst({
        where: {
          id: dispositivoId,
          estado: "ACTIVO",
        },
      });

      if (!dispositivo) {
        throw new Error("El dispositivo no existe o está inactivo");
      }

      // =========================================
      // 5. PROCESAR PRODUCTOS
      // =========================================

      for (const detalle of entrada.detalles) {
        const producto = await tx.producto.findUnique({
          where: {
            id: detalle.productoId,
          },
        });

        if (!producto) {
          throw new Error(`El producto ${detalle.productoId} no existe`);
        }

        const stockAnterior = producto.stockActual;

        const cantidad = detalle.cantidad;

        const stockPosterior = stockAnterior.sub(cantidad);

        // =======================================
        // 6. EVITAR STOCK NEGATIVO (atómico)
        // =======================================

        if (stockPosterior.lessThan(0)) {
          throw new Error(
            `No se puede anular la entrada porque el producto ${producto.nombre} ya no tiene suficiente stock`,
          );
        }

        // =======================================
        // 7. ACTUALIZAR STOCK
        // =======================================

        const actualizado = await tx.producto.updateMany({
          where: {
            id: producto.id,
            stockActual: { gte: cantidad },
          },
          data: {
            stockActual: { decrement: cantidad },
          },
        });

        if (actualizado.count === 0) {
          throw new Error(
            `No se puede anular la entrada porque el producto ${producto.nombre} ya no tiene suficiente stock`,
          );
        }

        // =======================================
        // 8. CREAR MOVIMIENTO INVERSO
        // =======================================

        await tx.movimiento_inventario.create({
          data: {
            productoId: producto.id,

            usuarioId,

            dispositivoId,

            tipo: "SALIDA",

            cantidad,

            stockAnterior,
            stockPosterior,

            referenciaTipo: "ENTRADA",

            referenciaId: entrada.id,

            motivo: `Anulación de entrada #${entrada.numero.toString()}`,
          },
        });
      }

      // =========================================
      // 9. CAMBIAR ESTADO
      // =========================================

      const entradaAnulada = await tx.entrada_inventario.update({
        where: {
          id: entrada.id,
        },
        data: {
          estado: "ANULADA",
        },
        include: {
          proveedor: true,

          detalles: {
            include: {
              producto: true,
            },
          },
        },
      });

      return entradaAnulada;
    });
  }
}
