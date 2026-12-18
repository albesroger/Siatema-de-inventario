import { mensajeSeguro } from "../utils/errores.js";
import { Response } from "express";

import { AuthRequest } from "../middlewares/auth.middleware.js";
import { EntradaService } from "../services/entrada.service.js";
import { serializeBigInt } from "../utils/bigint.js";

const entradaService = new EntradaService();

export class EntradaController {
  async crear(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Usuario no autenticado",
        });
      }

      const entrada = await entradaService.crear(
        req.body,
        req.user.usuarioId,
        );

      return res.status(201).json({
        success: true,
        data: serializeBigInt(entrada),
      });
    } catch (error) {
      return res.status(400).json({
        success: false,
        message:
          mensajeSeguro(error, "Error al registrar la entrada"),
      });
    }
  }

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
        estado,
        fechaInicio,
        fechaFin,
        page,
        limit,
        sortBy,
        sortDir,
      } = (req as any).validatedQuery as Record<string, string | undefined>;

      const resultado = await entradaService.listar({
        q,
        estado,
        fechaInicio,
        fechaFin,
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined,
        sortBy: sortBy as string | undefined,
        sortDir: (sortDir === "asc" || sortDir === "desc"
          ? sortDir
          : undefined) as "asc" | "desc" | undefined,
      });

      return res.json({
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
          mensajeSeguro(error, "Error al obtener las entradas"),
      });
    }
  }

  async obtenerPorId(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Usuario no autenticado",
        });
      }

      const { id } = req.params;

      if (typeof id !== "string") {
        return res.status(400).json({
          success: false,
          message: "El id no es válido",
        });
      }

      const entrada = await entradaService.obtenerPorId(id);

      return res.json({
        success: true,
        data: serializeBigInt(entrada),
      });
    } catch (error) {
      return res.status(404).json({
        success: false,
        message:
          mensajeSeguro(error, "Entrada no encontrada"),
      });
    }
  }

  async anular(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Usuario no autenticado",
        });
      }

      const { id } = req.params;
      const { dispositivoId } = req.body;

      if (typeof id !== "string") {
        return res.status(400).json({
          success: false,
          message: "El id no es válido",
        });
      }

      if (typeof dispositivoId !== "string") {
        return res.status(400).json({
          success: false,
          message: "El dispositivoId es obligatorio",
        });
      }

      const entrada = await entradaService.anular(
        id,
        req.user.usuarioId,
        dispositivoId,
      );

      return res.status(200).json({
        success: true,
        data: serializeBigInt(entrada),
      });
    } catch (error) {
      return res.status(400).json({
        success: false,
        message:
          mensajeSeguro(error, "No se pudo anular la entrada"),
      });
    }
  }
}
