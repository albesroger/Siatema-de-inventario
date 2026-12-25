import { Prisma } from "../generated/prisma/client";
import { prisma } from "../config/database.js";

import { CrearVentaInput, AnularVentaInput } from "../schemas/venta.schema.js";
import { transaccionSerializada } from "../utils/transaccion.js";
import { diaLocal } from "./cierreCaja.service.js";

const UNIDADES_ENTERAS = new Set(["UNIDAD", "CAJA", "PAQUETE", "DOCENA"]);

export class VentaService {
  async crearVenta(
    data: CrearVentaInput,
    usuarioId: string,
  ) {
    return transaccionSerializada(async (tx) => {
      // ========================================================
      // 1. VALIDAR USUARIO
      // ========================================================

      const usuario = await tx.usuario.findFirst({
        where: {
          id: usuarioId,
          estado: "ACTIVO",
        },
      });

      if (!usuario) {
        throw new Error("El usuario no existe o está inactivo");
      }

      // ========================================================
      // 2. VALIDAR DISPOSITIVO
      // ========================================================

      const dispositivo = await tx.dispositivo.findFirst({
        where: {
          id: data.dispositivoId,
          estado: "ACTIVO",
        },
      });

      if (!dispositivo) {
        throw new Error("El dispositivo no existe o está inactivo");
      }

      // ========================================================
      // 3. VALIDAR CAJA ABIERTA
      // ========================================================
      // Sin una sesión de caja abierta no se pueden registrar ventas: el
      // cierre diario necesita saber a qué sesión pertenece cada venta.

      const cierre = await tx.cierre_caja.findFirst({
        where: { estado: "ABIERTA" },
        select: { id: true, dia: true },
      });

      if (!cierre) {
        throw new Error(
          "No hay una caja abierta. Abre la caja antes de registrar ventas.",
        );
      }

      // Un cierre de un día anterior no debe recibir ventas de hoy.
      if (cierre.dia !== diaLocal()) {
        throw new Error(
          `El cierre de caja del ${cierre.dia} sigue abierto. Ciérralo antes de registrar ventas de hoy.`,
        );
      }

      // ========================================================
      // 4. VALIDAR PRODUCTOS REPETIDOS
      // ========================================================

      const productosIds = data.detalles.map((detalle) => detalle.productoId);

      const productosUnicos = new Set(productosIds);

      if (productosUnicos.size !== productosIds.length) {
        throw new Error(
          "No se puede incluir el mismo producto más de una vez en la venta",
        );
      }

      // ========================================================
      // 4. OBTENER PRODUCTOS
      // ========================================================

      const productos = await tx.producto.findMany({
        where: {
          id: {
            in: productosIds,
          },
          estado: "ACTIVO",
        },
      });

      // ========================================================
      // 5. VALIDAR PRODUCTOS
      // ========================================================

      if (productos.length !== productosIds.length) {
        throw new Error("Uno o más productos no existen o están inactivos");
      }

      // ========================================================
      // 6. CALCULAR DETALLES
      // ========================================================

      const detallesCalculados = data.detalles.map((detalle) => {
        const producto = productos.find((p) => p.id === detalle.productoId);

        if (!producto) {
          throw new Error(`No se encontró el producto ${detalle.productoId}`);
        }

        const cantidad = new Prisma.Decimal(detalle.cantidad);

        if (
          UNIDADES_ENTERAS.has(producto.unidadMedida) &&
          !cantidad.isInteger()
        ) {
          throw new Error(
            `La cantidad del producto "${producto.nombre}" debe ser un número entero`,
          );
        }

        const precioUnitario = producto.precioVenta;

        const descuento = new Prisma.Decimal(detalle.descuento ?? 0);

        const importe = cantidad.mul(precioUnitario);

        const subtotal = importe.sub(descuento);

        if (subtotal.lessThan(0)) {
          throw new Error(
            `El descuento del producto "${producto.nombre}" no puede ser mayor que su importe`,
          );
        }

        // ======================================================
        // VALIDAR STOCK
        // ======================================================

        if (producto.stockActual.lessThan(cantidad)) {
          throw new Error(
            `Stock insuficiente para "${producto.nombre}". Stock disponible: ${producto.stockActual.toString()}`,
          );
        }

        return {
          producto,
          cantidad,
          precioUnitario,
          descuento,
          subtotal,
        };
      });

      // ========================================================
      // 7. SUBTOTAL
      // ========================================================

      const subtotal = detallesCalculados.reduce(
        (total, detalle) => total.add(detalle.subtotal),
        new Prisma.Decimal(0),
      );

      // ========================================================
      // 8. DESCUENTO GENERAL
      // ========================================================

      const descuento = new Prisma.Decimal(data.descuento ?? 0);

      if (descuento.greaterThan(subtotal)) {
        throw new Error(
          "El descuento general no puede ser mayor que el subtotal",
        );
      }

      // ========================================================
      // 9. IMPUESTO
      // ========================================================

      const impuesto = new Prisma.Decimal(data.impuesto ?? 0);

      // ========================================================
      // 10. TOTAL
      // ========================================================

      const total = subtotal.sub(descuento).add(impuesto);

      // ========================================================
      // 11. GENERAR NÚMERO
      // ========================================================

      const ultimaVenta = await tx.venta.findFirst({
        orderBy: {
          numero: "desc",
        },
        select: {
          numero: true,
        },
      });

      const numero = ultimaVenta ? ultimaVenta.numero + BigInt(1) : BigInt(1);

      // ========================================================
      // 12. CREAR VENTA
      // ========================================================

      const venta = await tx.venta.create({
        data: {
          usuarioId,
          dispositivoId: data.dispositivoId,

          numero,

          subtotal,
          descuento,
          impuesto,
          total,

          metodoPago: data.metodoPago,

          estado: "COMPLETADA",

          cierreId: cierre.id,
        },
      });

      // ========================================================
      // 13. CREAR DETALLES + ACTUALIZAR STOCK
      // ========================================================

      for (const detalle of detallesCalculados) {
        const producto = detalle.producto;

        const stockAnterior = producto.stockActual;

        const stockPosterior = stockAnterior.sub(detalle.cantidad);

        // ------------------------------------------------------
        // CREAR DETALLE
        // ------------------------------------------------------

        await tx.detalle_venta.create({
          data: {
            ventaId: venta.id,
            productoId: producto.id,

            cantidad: detalle.cantidad,

            precioUnitario: detalle.precioUnitario,

            descuento: detalle.descuento,

            subtotal: detalle.subtotal,
          },
        });

        // ------------------------------------------------------
        // ACTUALIZAR STOCK (atómico y condicional: nunca negativo)
        // ------------------------------------------------------

        const actualizado = await tx.producto.updateMany({
          where: {
            id: producto.id,
            stockActual: { gte: detalle.cantidad },
          },
          data: {
            stockActual: { decrement: detalle.cantidad },
          },
        });

        if (actualizado.count === 0) {
          throw new Error(
            `Stock insuficiente para "${producto.nombre}". Stock disponible: ${stockAnterior.toString()}`,
          );
        }

        // ------------------------------------------------------
        // REGISTRAR MOVIMIENTO
        // ------------------------------------------------------

        await tx.movimiento_inventario.create({
          data: {
            productoId: producto.id,
            usuarioId,
            dispositivoId: data.dispositivoId,

            tipo: "VENTA",

            cantidad: detalle.cantidad,

            stockAnterior,
            stockPosterior,

            referenciaTipo: "VENTA",
            referenciaId: venta.id,

            motivo: `Venta #${numero.toString()}`,
          },
        });
      }

      // ========================================================
      // 14. DEVOLVER VENTA
      // ========================================================

      return tx.venta.findUnique({
        where: {
          id: venta.id,
        },
        include: {
          detalleVenta: {
            include: {
              producto: true,
            },
          },
        },
      });
    });
  }

  async obtenerVentaPorId(id: string) {
    const venta = await prisma.venta.findFirst({
      where: {
        id,
      },
      include: {
        detalleVenta: {
          include: {
            producto: {
              select: {
                id: true,
                codigo: true,
                nombre: true,
                unidadMedida: true,
              },
            },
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
      },
    });

    if (!venta) {
      throw new Error("Venta no encontrada");
    }

    return venta;
  }

  async listarVentas() {
    const ventas = await prisma.venta.findMany({
      include: {
        detalleVenta: {
          include: {
            producto: {
              select: {
                id: true,
                codigo: true,
                nombre: true,
                unidadMedida: true,
              },
            },
          },
        },
        // El detalle en el frontend muestra quién la hizo y desde
        // qué dispositivo; sin esto la lista llegaba sin esos datos.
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
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return ventas;
  }

  async anularVenta(
    ventaId: string,
    data: AnularVentaInput,
    usuarioId: string,
  ) {
    return transaccionSerializada(async (tx: Prisma.TransactionClient) => {
      // ========================================================
      // 1. BUSCAR VENTA
      // ========================================================

      const venta = await tx.venta.findFirst({
        where: {
          id: ventaId,
        },
        include: {
          detalleVenta: true,
        },
      });

      if (!venta) {
        throw new Error("La venta no existe");
      }

      // ========================================================
      // 2. VALIDAR ESTADO
      // ========================================================

      if (venta.estado === "ANULADA") {
        throw new Error("La venta ya está anulada");
      }

      // ========================================================
      // 3. VALIDAR QUE LA CAJA SIGA ABIERTA
      // ========================================================
      // Las ventas de un cierre ya cerrado forman parte de un arqueo
      // firmado y no pueden modificarse.

      if (venta.cierreId) {
        const cierre = await tx.cierre_caja.findUnique({
          where: { id: venta.cierreId },
          select: { estado: true },
        });

        if (cierre?.estado === "CERRADA") {
          throw new Error(
            "No se puede anular una venta de una caja ya cerrada",
          );
        }
      }

      // ========================================================
      // 4. DEVOLVER STOCK
      // ========================================================

      for (const detalle of venta.detalleVenta) {
        const producto = await tx.producto.findUnique({
          where: {
            id: detalle.productoId,
          },
        });

        if (!producto) {
          throw new Error(`No se encontró el producto ${detalle.productoId}`);
        }

        const stockAnterior = producto.stockActual;

        const stockPosterior = stockAnterior.add(detalle.cantidad);

        await tx.producto.update({
          where: {
            id: producto.id,
          },
          data: {
            stockActual: { increment: detalle.cantidad },
          },
        });

        // ======================================================
        // REGISTRAR MOVIMIENTO INVERSO
        // ======================================================

        await tx.movimiento_inventario.create({
          data: {
            productoId: producto.id,
            usuarioId,
            dispositivoId: venta.dispositivoId,

            tipo: "ENTRADA",

            cantidad: detalle.cantidad,

            stockAnterior,
            stockPosterior,

            referenciaTipo: "VENTA",
            referenciaId: venta.id,

            motivo:
              data.motivo ?? `Anulación de venta #${venta.numero.toString()}`,
          },
        });
      }

      // ========================================================
      // 4. ANULAR VENTA
      // ========================================================

      return tx.venta.update({
        where: {
          id: venta.id,
        },
        data: {
          estado: "ANULADA",
        },
        include: {
          detalleVenta: {
            include: {
              producto: true,
            },
          },
        },
      });
    });
  }
}

export default new VentaService();
