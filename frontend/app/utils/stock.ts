const UNIDADES_ENTERAS = new Set([
  "UNIDAD",
  "CAJA",
  "PAQUETE",
  "DOCENA",
]);

export const esUnidadEntera = (unidadMedida?: string | null): boolean =>
  UNIDADES_ENTERAS.has((unidadMedida ?? "").toUpperCase());

export const formatearCantidad = (
  value: string | number | null | undefined,
  unidadMedida?: string | null,
): string => {
  const numero = Number(value ?? 0);

  if (!Number.isFinite(numero)) return "0";

  if (esUnidadEntera(unidadMedida)) {
    return new Intl.NumberFormat("es-ES", {
      maximumFractionDigits: 0,
    }).format(Math.round(numero));
  }

  return new Intl.NumberFormat("es-ES", {
    maximumFractionDigits: 3,
  }).format(numero);
};
