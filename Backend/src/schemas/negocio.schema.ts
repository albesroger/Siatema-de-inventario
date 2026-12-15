import { z } from "zod";

export const actualizarNegocioSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres")
    .max(150)
    .optional(),

  nombreComercial: z.string().trim().max(150).nullable().optional(),

  direccion: z.string().trim().max(255).nullable().optional(),

  telefono: z.string().trim().max(50).nullable().optional(),

  moneda: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{3}$/, "La moneda debe ser un código de 3 letras")
    .transform((valor) => valor.toUpperCase())
    .optional(),
});

export type ActualizarNegocioInput = z.infer<typeof actualizarNegocioSchema>;
