import { Request, Response, NextFunction } from "express";

import { prisma } from "../config/database.js";
import { verificarToken } from "../config/jwt.js";

export interface AuthRequest extends Request {
  user?: {
    usuarioId: string;
    rol: string;
  };
}

const parseCookies = (header?: string): Record<string, string> => {
  if (!header) return {};

  return header.split(";").reduce<Record<string, string>>((cookies, part) => {
    const idx = part.indexOf("=");

    if (idx === -1) return cookies;

    const key = part.slice(0, idx).trim();

    if (!key) return cookies;

    const value = part.slice(idx + 1).trim();

    try {
      cookies[key] = decodeURIComponent(value);
    } catch {
      cookies[key] = value;
    }

    return cookies;
  }, {});
};

export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) => {
  const authorization = req.headers.authorization;

  let token: string | undefined;

  if (authorization) {
    const [type, value] = authorization.split(" ");

    if (type !== "Bearer" || !value) {
      return res.status(401).json({
        success: false,
        message: "Formato de token inválido",
      });
    }

    token = value;
  } else {
    token = parseCookies(req.headers.cookie).token;
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Token de autenticación requerido",
    });
  }

  let payload: ReturnType<typeof verificarToken>;

  try {
    payload = verificarToken(token);
  } catch {
    return res.status(401).json({
      success: false,
      message: "Token inválido o expirado",
    });
  }

  try {
    // El JWT solo identifica la sesión; el rol y el estado reales se leen
    // de la base de datos. Así, desactivar un usuario o cambiar su rol
    // surte efecto de inmediato.
    const usuario = await prisma.usuario.findFirst({
      where: {
        id: payload.usuarioId,
        estado: "ACTIVO",
      },
      select: {
        id: true,
        rol: true,
        sesionVersion: true,
      },
    });

    if (!usuario || usuario.sesionVersion !== payload.sesionVersion) {
      return res.status(401).json({
        success: false,
        message: "Sesión inválida o expirada. Inicia sesión de nuevo.",
      });
    }

    req.user = {
      usuarioId: usuario.id,
      rol: usuario.rol,
    };

    next();
  } catch (error) {
    // Un fallo de la base de datos no significa que el token sea inválido:
    // no conviene cerrar la sesión del usuario por un error transitorio.
    console.error("Error al validar la sesión:", error);

    return res.status(500).json({
      success: false,
      message: "No se pudo validar la sesión",
    });
  }
};
