import { z } from "zod";

export const loginSchema = z.object({
  username: z.string().min(1, "El username es requerido").max(100),

  password: z.string().min(1, "La contraseña es requerida"),
});

export const setupSchema = z.object({
  negocioNombre: z
    .string()
    .trim()
    .min(2, "El nombre del negocio debe tener al menos 2 caracteres")
    .max(150)
    .optional(),

  nombre: z
    .string()
    .trim()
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
});

export const cambiarPasswordSchema = z.object({
  passwordActual: z.string().min(1, "La contraseña actual es requerida"),

  passwordNueva: z
    .string()
    .min(10, "La nueva contraseña debe tener al menos 10 caracteres")
    .max(100),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type SetupInput = z.infer<typeof setupSchema>;
export type CambiarPasswordInput = z.infer<typeof cambiarPasswordSchema>;
