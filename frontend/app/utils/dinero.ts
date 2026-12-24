export const formatearDinero = (
  value: string | number | null | undefined,
  moneda: string,
): string => {
  const numero = Number(value ?? 0);
  const cantidad = Number.isFinite(numero) ? numero : 0;
  const monto = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cantidad);

  return `${monto} ${moneda}`;
};
