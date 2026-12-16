import { mensajeSeguro } from "../utils/errores.js";
import { Response } from "express";

import { AuthRequest } from "../middlewares/auth.middleware.js";
import { MovimientoService } from "../services/movimiento.service.js";
import { serializeBigInt } from "../utils/bigint.js";

const movimientoService = new MovimientoService();

export class MovimientoController {
  async listar(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Usuario no autenticado",
        });
      }

      const {
        q,
        tipo,
        fechaInicio,
        fechaFin,
        page,
        limit,
        sortBy,
        sortDir,
      } = (req as any).validatedQuery as Record<string, string | undefined>;

      const resultado = await movimientoService.listar({
        q,
        tipo,
        fechaInicio,
        fechaFin,
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined,
        sortBy: sortBy as string | undefined,
        sortDir: (sortDir === "asc" || sortDir === "desc"
          ? sortDir
          : undefined) as "asc" | "desc" | undefined,
      });

      return res.status(200).json({
        success: true,
        data: serializeBigInt(resultado.data),
        total: resultado.total,
        page: resultado.page,
        limit: resultado.limit,
        totalPages: resultado.totalPages,
      });
    } catch (error) {
      return res.status(400).json({
        success: false,
        message:
          mensajeSeguro(error, "Error al obtener los movimientos"),
      });
    }
  }
}
