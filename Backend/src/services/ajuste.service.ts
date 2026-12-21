import { Prisma } from "../generated/prisma/client";
import { prisma } from "../config/database.js";

import { CrearAjusteDTO } from "../schemas/ajuste.schema.js";
import { transaccionSerializada } from "../utils/transaccion.js";

const UNIDADES_ENTERAS = new Set(["UNIDAD", "CAJA", "PAQUETE", "DOCENA"]);

export class AjusteService {
  async crear(
    data: CrearAjusteDTO,
    usuarioId: string,
  ) {
    return transaccionSerializada(async (tx) => {
      // =================================================
      // 1. VALIDAR USUARIO
      // =================================================

      const usuario = await tx.usuario.findFirst({
        where: {
          id: usuarioId,
          estado: "ACTIVO",
        },
      });

      if (!usuario) {
        throw new Error("El usuario no existe o está inactivo");
      }

      // =================================================
      // 2. VALIDAR DISPOSITIVO
      // =================================================

      const dispositivo = await tx.dispositivo.findFirst({
        where: {
          id: data.dispositivoId,
          estado: "ACTIVO",
        },
      });

      if (!dispositivo) {
        throw new Error("El dispositivo no existe o está inactivo");
      }

      // =================================================
      // 3. GENERAR NUMERO
      // =================================================

      const ultimoAjuste = await tx.ajuste_inventario.findFirst({
        orderBy: {
          numero: "desc",
        },
      });

      const numero = ultimoAjuste ? ultimoAjuste.numero + BigInt(1) : BigInt(1);

      // =================================================
      // 4. VALIDAR PRODUCTOS
      // =================================================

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

      // =================================================
      // 5. CREAR CABECERA
      // =================================================

      const ajuste = await tx.ajuste_inventario.create({
        data: {
          usuarioId,

          dispositivoId: data.dispositivoId,

          numero,

          tipo: data.tipo,

          motivo: data.motivo,

          observaciones: data.observaciones,

          estado: "COMPLETADA",
        },
      });

      // =================================================
      // 6. PROCESAR DETALLES
      // =================================================

      for (const detalle of data.detalles) {
        const producto = productos.find((p) => p.id === detalle.productoId);

        if (!producto) {
          throw new Error("Producto no encontrado");
        }

        // ===============================================
        // STOCK ACTUAL
        // ===============================================

        const stockAnterior = producto.stockActual;

        const cantidad = new Prisma.Decimal(detalle.cantidad);

        if (
          UNIDADES_ENTERAS.has(producto.unidadMedida) &&
          !cantidad.isInteger()
        ) {
          throw new Error(
            `La cantidad del producto "${producto.nombre}" debe ser un número entero`,
          );
        }

        // ===============================================
        // CALCULAR STOCK NUEVO
        // ===============================================

        let stockNuevo: Prisma.Decimal;

        if (data.tipo === "POSITIVO") {
          stockNuevo = stockAnterior.add(cantidad);
        } else {
          stockNuevo = stockAnterior.sub(cantidad);

          // =============================================
          // NO PERMITIR STOCK NEGATIVO
          // =============================================

          if (stockNuevo.lessThan(0)) {
            throw new Error(
              `Stock insuficiente para ${producto.nombre}. Stock actual: ${stockAnterior.toString()}`,
            );
          }
        }

        // ===============================================
        // CREAR DETALLE
        // ===============================================

        await tx.detalle_ajuste.create({
          data: {
            ajusteId: ajuste.id,

            productoId: producto.id,

            cantidad,

            stockAnterior,

            stockNuevo,

            observaciones: detalle.observaciones,
          },
        });

        // ===============================================
        // ACTUALIZAR PRODUCTO (atómico y condicional)
        // ===============================================

        if (data.tipo === "POSITIVO") {
          await tx.producto.update({
            where: { id: producto.id },
            data: { stockActual: { increment: cantidad } },
          });
        } else {
          const actualizado = await tx.producto.updateMany({
            where: {
              id: producto.id,
              stockActual: { gte: cantidad },
            },
            data: { stockActual: { decrement: cantidad } },
          });

          if (actualizado.count === 0) {
            throw new Error(
              `Stock insuficiente para ${producto.nombre}. Stock actual: ${stockAnterior.toString()}`,
            );
          }
        }

        // ===============================================
        // TIPO DE MOVIMIENTO
        // ===============================================

        const tipoMovimiento =
          data.tipo === "POSITIVO" ? "AJUSTE_POSITIVO" : "AJUSTE_NEGATIVO";

        // ===============================================
        // CREAR MOVIMIENTO
        // ===============================================

        await tx.movimiento_inventario.create({
          data: {
            productoId: producto.id,

            usuarioId,

            dispositivoId: data.dispositivoId,

            tipo: tipoMovimiento,

            cantidad,

            stockAnterior,

            stockPosterior: stockNuevo,

            referenciaTipo: "AJUSTE",

            referenciaId: ajuste.id,

            motivo: data.motivo,
          },
        });
      }

      // =================================================
      // 7. DEVOLVER AJUSTE
      // =================================================

      return tx.ajuste_inventario.findUnique({
        where: {
          id: ajuste.id,
        },

        include: {
          detalles: {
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
    });
  }

  async listar() {
    const ajustes = await prisma.ajuste_inventario.findMany({
      include: {
        detalles: {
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
      orderBy: {
        createdAt: "desc",
      },
    });

    return ajustes;
  }
}
