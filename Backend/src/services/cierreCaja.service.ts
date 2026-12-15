import { prisma } from "../config/database.js";
import { Prisma } from "../generated/prisma/client.js";
import { transaccionSerializada } from "../utils/transaccion.js";

/**
 * Día local en formato YYYY-MM-DD. Se usa como clave única para permitir
 * un solo cierre de caja por día.
 */
export const diaLocal = (fecha = new Date()): string => {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");

  return `${anio}-${mes}-${dia}`;
};

const dosDecimales = (valor: Prisma.Decimal) => valor.toDecimalPlaces(2);

type ClientePrisma = Prisma.TransactionClient | typeof prisma;

interface TotalesCierre {
  totalEfectivo: Prisma.Decimal;
  totalOtros: Prisma.Decimal;
  totalVentas: Prisma.Decimal;
  cantidadVentas: number;
  cantidadAnuladas: number;
  totalAnulado: Prisma.Decimal;
}

const calcularTotales = async (
  cliente: ClientePrisma,
  cierreId: string,
): Promise<TotalesCierre> => {
  const ventas = await cliente.venta.findMany({
    where: { cierreId },
    select: {
      total: true,
      metodoPago: true,
      estado: true,
    },
  });

  let totalEfectivo = new Prisma.Decimal(0);
  let totalOtros = new Prisma.Decimal(0);
  let totalVentas = new Prisma.Decimal(0);
  let totalAnulado = new Prisma.Decimal(0);
  let cantidadVentas = 0;
  let cantidadAnuladas = 0;

  for (const venta of ventas) {
    if (venta.estado === "COMPLETADA") {
      totalVentas = totalVentas.add(venta.total);
      cantidadVentas += 1;

      if (venta.metodoPago === "EFECTIVO") {
        totalEfectivo = totalEfectivo.add(venta.total);
      } else {
        totalOtros = totalOtros.add(venta.total);
      }
    } else if (venta.estado === "ANULADA") {
      totalAnulado = totalAnulado.add(venta.total);
      cantidadAnuladas += 1;
    }
  }

  return {
    totalEfectivo: dosDecimales(totalEfectivo),
    totalOtros: dosDecimales(totalOtros),
    totalVentas: dosDecimales(totalVentas),
    cantidadVentas,
    cantidadAnuladas,
    totalAnulado: dosDecimales(totalAnulado),
  };
};

const incluirUsuarios = {
  usuarioApertura: {
    select: {
      id: true,
      nombre: true,
      username: true,
    },
  },
  usuarioCierre: {
    select: {
      id: true,
      nombre: true,
      username: true,
    },
  },
} as const;

export class CierreCajaService {
  /**
   * Estado actual de la caja. Devuelve la sesión abierta con sus totales en
   * vivo, o la información necesaria para abrir/ver el cierre del día.
   */
  async actual() {
    const abierta = await prisma.cierre_caja.findFirst({
      where: { estado: "ABIERTA" },
      orderBy: { abiertaAt: "desc" },
      include: incluirUsuarios,
    });

    const ultimaCerrada = await prisma.cierre_caja.findFirst({
      where: { estado: "CERRADA" },
      orderBy: { cerradaAt: "desc" },
      select: { efectivoContado: true },
    });

    const fondoInicialSugerido = ultimaCerrada?.efectivoContado ?? null;

    if (abierta) {
      const totales = await calcularTotales(prisma, abierta.id);

      return {
        estado: "ABIERTA" as const,
        cierre: {
          ...abierta,
          ...totales,
          efectivoEsperado: dosDecimales(
            abierta.fondoInicial.add(totales.totalEfectivo),
          ),
        },
        fondoInicialSugerido,
      };
    }

    const cierreHoy = await prisma.cierre_caja.findUnique({
      where: { dia: diaLocal() },
      include: incluirUsuarios,
    });

    return {
      estado: (cierreHoy?.estado === "CERRADA"
        ? "CERRADA"
        : "SIN_ABRIR") as "CERRADA" | "SIN_ABRIR",
      cierre: cierreHoy,
      fondoInicialSugerido,
    };
  }

  async abrir(
    usuarioId: string,
    data: { fondoInicial: number; observaciones?: string },
  ) {
    return transaccionSerializada(async (tx) => {
      const abierta = await tx.cierre_caja.findFirst({
        where: { estado: "ABIERTA" },
        select: { id: true },
      });

      if (abierta) {
        throw new Error(
          "Ya hay una caja abierta. Debes cerrarla antes de abrir otra.",
        );
      }

      const hoy = diaLocal();

      const cierreHoy = await tx.cierre_caja.findUnique({
        where: { dia: hoy },
        select: { id: true },
      });

      if (cierreHoy) {
        throw new Error("Ya existe un cierre de caja para hoy");
      }

      const cierre = await tx.cierre_caja.create({
        data: {
          dia: hoy,
          estado: "ABIERTA",
          fondoInicial: dosDecimales(new Prisma.Decimal(data.fondoInicial)),
          observaciones: data.observaciones,
          usuarioAperturaId: usuarioId,
        },
        include: incluirUsuarios,
      });

      return cierre;
    });
  }

  /**
   * Cierre con conteo de efectivo. Guarda una foto de los totales para que
   * el historial no cambie aunque luego se corrijan datos.
   */
  async cerrar(
    cierreId: string,
    usuarioId: string,
    data: { efectivoContado: number; observaciones?: string },
  ) {
    return transaccionSerializada(async (tx) => {
      const cierre = await tx.cierre_caja.findUnique({
        where: { id: cierreId },
      });

      if (!cierre) {
        throw new Error("El cierre de caja no existe");
      }

      if (cierre.estado !== "ABIERTA") {
        throw new Error("El cierre de caja ya está cerrado");
      }

      const totales = await calcularTotales(tx, cierre.id);

      const efectivoContado = dosDecimales(
        new Prisma.Decimal(data.efectivoContado),
      );

      const efectivoEsperado = dosDecimales(
        cierre.fondoInicial.add(totales.totalEfectivo),
      );

      const diferencia = dosDecimales(
        efectivoContado.sub(efectivoEsperado),
      );

      return tx.cierre_caja.update({
        where: { id: cierre.id },
        data: {
          estado: "CERRADA",
          cerradaAt: new Date(),
          usuarioCierreId: usuarioId,
          ...totales,
          efectivoContado,
          efectivoEsperado,
          diferencia,
          observacionesCierre: data.observaciones,
        },
        include: incluirUsuarios,
      });
    });
  }

  async listar() {
    return prisma.cierre_caja.findMany({
      orderBy: { abiertaAt: "desc" },
      take: 100,
      include: incluirUsuarios,
    });
  }

  async obtenerPorId(id: string) {
    const cierre = await prisma.cierre_caja.findUnique({
      where: { id },
      include: {
        ...incluirUsuarios,
        ventas: {
          orderBy: { numero: "asc" },
          select: {
            id: true,
            numero: true,
            total: true,
            metodoPago: true,
            estado: true,
            createdAt: true,
            usuario: {
              select: {
                id: true,
                nombre: true,
                username: true,
              },
            },
          },
        },
      },
    });

    if (!cierre) {
      throw new Error("El cierre de caja no existe");
    }

    return cierre;
  }
}
