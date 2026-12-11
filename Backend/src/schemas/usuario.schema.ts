import { z } from "zod";

export const crearUsuarioSchema = z.object({
  nombre: z
    .string()
    .min(2, "El nombre debe tener al menos 2 caracteres")
    .max(150),

  username: z
    .string()
    .trim()
    .min(3, "El username debe tener al menos 3 caracteres")
    .max(100)
    .regex(
      /^[a-zA-Z0-9._-]+$/,
      "El username solo puede contener letras, números, puntos, guiones y guiones bajos",
    ),

  password: z
    .string()
    .min(10, "La contraseña debe tener al menos 10 caracteres")
    .max(100),

  rol: z.enum(["ADMINISTRADOR", "VENDEDOR"]).default("VENDEDOR"),

  estado: z.enum(["ACTIVO", "INACTIVO"]).default("ACTIVO"),
});

export const actualizarUsuarioSchema = z.object({
  nombre: z.string().min(2).max(150).optional(),

  username: z.string().trim().min(3).max(100).optional(),

  password: z.string().min(10, "La contraseña debe tener al menos 10 caracteres").max(100).optional(),

  rol: z.enum(["ADMINISTRADOR", "VENDEDOR"]).optional(),

  estado: z.enum(["ACTIVO", "INACTIVO"]).optional(),
});

export const cambiarEstadoUsuarioSchema = z.object({
  estado: z.enum(["ACTIVO", "INACTIVO"]),
});
