import { Response } from "express";

import { AuthRequest } from "../middlewares/auth.middleware.js";
import * as negocioService from "../services/negocio.service.js";
import { mensajeSeguro } from "../utils/errores.js";

export const obtener = async (_req: AuthRequest, res: Response) => {
  try {
    const negocio = await negocioService.obtenerNegocio();

    return res.status(200).json({
      success: true,
      data: {
        id: negocio.id,
        nombre: negocio.nombre,
        nombreComercial: negocio.nombre_comercial,
        direccion: negocio.direccion,
        telefono: negocio.telefono,
        moneda: negocio.moneda,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: mensajeSeguro(error, "Error al obtener los datos del negocio"),
    });
  }
};

export const actualizar = async (req: AuthRequest, res: Response) => {
  try {
    const negocio = await negocioService.actualizarNegocio(req.body);

    return res.status(200).json({
      success: true,
      message: "Datos del negocio actualizados correctamente",
      data: {
        id: negocio.id,
        nombre: negocio.nombre,
        nombreComercial: negocio.nombre_comercial,
        direccion: negocio.direccion,
        telefono: negocio.telefono,
        moneda: negocio.moneda,
      },
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: mensajeSeguro(error, "Error al actualizar los datos del negocio"),
    });
  }
};
