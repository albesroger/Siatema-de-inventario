import { Response } from "express";

import { AuthRequest } from "../middlewares/auth.middleware.js";
import { CierreCajaService } from "../services/cierreCaja.service.js";
import { serializeBigInt } from "../utils/bigint.js";
import { mensajeSeguro } from "../utils/errores.js";

const cierreCajaService = new CierreCajaService();

export class CierreCajaController {
  async actual(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Usuario no autenticado",
        });
      }

      const estado = await cierreCajaService.actual();

      return res.status(200).json({
        success: true,
        data: serializeBigInt(estado),
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: mensajeSeguro(error, "Error al obtener el estado de la caja"),
      });
    }
  }

  async abrir(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Usuario no autenticado",
        });
      }

      const cierre = await cierreCajaService.abrir(
        req.user.usuarioId,
        req.body,
      );

      return res.status(201).json({
        success: true,
        message: "Caja abierta correctamente",
        data: serializeBigInt(cierre),
      });
    } catch (error) {
      return res.status(400).json({
        success: false,
        message: mensajeSeguro(error, "Error al abrir la caja"),
      });
    }
  }

  async cerrar(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Usuario no autenticado",
        });
      }

      const cierre = await cierreCajaService.cerrar(
        req.params.id as string,
        req.user.usuarioId,
        req.body,
      );

      return res.status(200).json({
        success: true,
        message: "Caja cerrada correctamente",
        data: serializeBigInt(cierre),
      });
    } catch (error) {
      return res.status(400).json({
        success: false,
        message: mensajeSeguro(error, "Error al cerrar la caja"),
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

      const cierres = await cierreCajaService.listar();

      return res.status(200).json({
        success: true,
        data: serializeBigInt(cierres),
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: mensajeSeguro(error, "Error al listar los cierres de caja"),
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

      const cierre = await cierreCajaService.obtenerPorId(
        req.params.id as string,
      );

      return res.status(200).json({
        success: true,
        data: serializeBigInt(cierre),
      });
    } catch (error) {
      return res.status(404).json({
        success: false,
        message: mensajeSeguro(error, "El cierre de caja no existe"),
      });
    }
  }
}
