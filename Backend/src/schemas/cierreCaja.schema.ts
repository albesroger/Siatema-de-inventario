import { z } from "zod";

export const abrirCierreSchema = z.object({
  fondoInicial: z.coerce
    .number()
    .min(0, "El fondo inicial no puede ser negativo"),

  observaciones: z.string().trim().max(500).optional(),
});

export const cerrarCierreSchema = z.object({
  efectivoContado: z.coerce
    .number()
    .min(0, "El efectivo contado no puede ser negativo"),

  observaciones: z.string().trim().max(500).optional(),
});

export type AbrirCierreInput = z.infer<typeof abrirCierreSchema>;
export type CerrarCierreInput = z.infer<typeof cerrarCierreSchema>;
