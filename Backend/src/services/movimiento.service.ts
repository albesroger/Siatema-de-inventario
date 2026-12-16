import { Prisma } from "../generated/prisma/client";
import { prisma } from "../config/database.js";

export interface MovimientoPaginatedResult {
  data: Awaited<ReturnType<typeof prisma.movimiento_inventario.findMany>>;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export class MovimientoService {
  async listar(
    filtros: {
      q?: string;
      tipo?: string;
      fechaInicio?: string;
      fechaFin?: string;
      page?: number;
      limit?: number;
      sortBy?: string;
      sortDir?: "asc" | "desc";
    } = {},
  ): Promise<MovimientoPaginatedResult> {
    const {
      q,
      tipo,
      fechaInicio,
      fechaFin,
      page = 1,
      limit = 20,
      sortBy = "createdAt",
      sortDir = "desc",
    } = filtros;

    const where: Prisma.movimiento_inventarioWhereInput = {};

    if (q) {
      where.OR = [
        {
          producto: {
            nombre: { contains: q, mode: "insensitive" as any },
          },
        } as any,
        {
          producto: {
            codigo: { contains: q, mode: "insensitive" as any },
          },
        } as any,
        {
          usuario: {
            nombre: { contains: q, mode: "insensitive" as any },
          },
        } as any,
        {
          usuario: {
            username: { contains: q, mode: "insensitive" as any },
          },
        } as any,
      ];
    }

    if (tipo) {
      where.tipo = tipo;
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
      prisma.movimiento_inventario.findMany({
        where,
        include: {
          producto: {
            select: {
              id: true,
              codigo: true,
              nombre: true,
              unidadMedida: true,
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
          [sortBy]: sortDir,
        },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.movimiento_inventario.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return { data, total, page, limit, totalPages };
  }
}
