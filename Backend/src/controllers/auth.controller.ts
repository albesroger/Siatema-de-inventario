import { Request, Response } from "express";

import { JWT_EXPIRES_IN } from "../config/jwt.js";
import { AuthRequest } from "../middlewares/auth.middleware.js";
import * as authService from "../services/auth.service.js";
import { mensajeSeguro } from "../utils/errores.js";

const AUTH_COOKIE_NAME = "token";

const msDesdeExpira = (expiresIn: string): number => {
  const match = expiresIn.match(/^(\d+)([smhd])$/);

  if (!match) return 8 * 60 * 60 * 1000;

  const value = parseInt(match[1], 10);
  const secondsPerUnit: Record<string, number> = {
    s: 1,
    m: 60,
    h: 3600,
    d: 86400,
  };
  const seconds = secondsPerUnit[match[2]] ?? 3600;

  return value * seconds * 1000;
};

/**
 * La app de escritorio sirve la interfaz por HTTP en loopback. Marcar la
 * cookie como Secure en ese contexto puede impedir que el navegador la
 * guarde. Solo se activa con HTTPS o si se fuerza por variable de entorno.
 */
const cookieEsSegura = (req: Request): boolean =>
  process.env.COOKIE_SECURE === "true" || req.secure;

const cookieOptions = (req: Request) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: cookieEsSegura(req),
  maxAge: msDesdeExpira(JWT_EXPIRES_IN),
  path: "/",
});

export const setupStatus = async (_req: Request, res: Response) => {
  try {
    const requiereConfiguracion = await authService.requiereConfiguracion();

    return res.status(200).json({
      success: true,
      data: { requiereConfiguracion },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: mensajeSeguro(error, "Error al comprobar la configuración"),
    });
  }
};

export const setup = async (req: Request, res: Response) => {
  try {
    const resultado = await authService.setup(req.body);

    res.cookie(AUTH_COOKIE_NAME, resultado.token, cookieOptions(req));

    return res.status(201).json({
      success: true,
      message: "Configuración inicial completada",
      data: resultado,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: mensajeSeguro(error, "Error al completar la configuración"),
    });
  }
};

export const login = async (req: Request, res: Response) => {
  try {
    const resultado = await authService.login(req.body);

    res.cookie(AUTH_COOKIE_NAME, resultado.token, cookieOptions(req));

    return res.status(200).json({
      success: true,
      message: "Inicio de sesión exitoso",
      data: resultado,
    });
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: mensajeSeguro(error, "Error al iniciar sesión"),
    });
  }
};

export const logout = (req: Request, res: Response) => {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieEsSegura(req),
    path: "/",
  });

  return res.status(200).json({
    success: true,
    message: "Sesión cerrada correctamente",
  });
};

export const me = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Usuario no autenticado",
      });
    }

    const usuario = await authService.me(req.user.usuarioId);

    if (!usuario) {
      return res.status(404).json({
        success: false,
        message: "Usuario no encontrado",
      });
    }

    return res.status(200).json({
      success: true,
      data: usuario,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Error al obtener la sesión",
    });
  }
};

export const cambiarPassword = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Usuario no autenticado",
      });
    }

    const resultado = await authService.cambiarPassword(
      req.user.usuarioId,
      req.body,
    );

    res.cookie(AUTH_COOKIE_NAME, resultado.token, cookieOptions(req));

    return res.status(200).json({
      success: true,
      message: "Contraseña actualizada correctamente",
      data: resultado,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: mensajeSeguro(error, "Error al actualizar la contraseña"),
    });
  }
};
