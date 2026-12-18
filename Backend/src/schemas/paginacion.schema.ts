import { z } from "zod";

/**
 * Parámetros comunes de paginación y búsqueda para listados.
 */
export const paginacionSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce.number().int().min(1).max(100).default(20),

  sortBy: z.string().optional(),

  sortDir: z.enum(["asc", "desc"]).default("asc"),
});

/**
 * Parámetros de búsqueda para productos.
 */
export const buscarProductosSchema = paginacionSchema.extend({
  q: z.string().trim().optional(),

  categoriaId: z.string().uuid().optional(),

  estado: z.enum(["ACTIVO", "INACTIVO"]).optional(),
});

/**
 * Parámetros de búsqueda para movimientos.
 */
export const buscarMovimientosSchema = paginacionSchema.extend({
  q: z.string().trim().optional(),

  tipo: z.enum(["ENTRADA", "SALIDA", "AJUSTE_POSITIVO", "AJUSTE_NEGATIVO"]).optional(),

  fechaInicio: z.string().datetime().optional(),

  fechaFin: z.string().datetime().optional(),
});

/**
 * Parámetros de búsqueda para entradas y salidas.
 */
export const buscarOperacionesSchema = paginacionSchema.extend({
  q: z.string().trim().optional(),

  estado: z.enum(["COMPLETADA", "ANULADA"]).optional(),

  fechaInicio: z.string().datetime().optional(),

  fechaFin: z.string().datetime().optional(),
});

export type PaginacionInput = z.infer<typeof paginacionSchema>;
export type BuscarProductosInput = z.infer<typeof buscarProductosSchema>;
export type BuscarMovimientosInput = z.infer<typeof buscarMovimientosSchema>;
export type BuscarOperacionesInput = z.infer<typeof buscarOperacionesSchema>;

/**
 * Respuesta paginada estándar.
 */
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
