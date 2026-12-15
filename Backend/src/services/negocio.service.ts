import { prisma } from "../config/database.js";

/**
 * La aplicación maneja un único negocio por instalación. Esta fila
 * funciona como configuración global del sistema.
 */
export const obtenerNegocio = async () => {
  let negocio = await prisma.negocio.findFirst({
    orderBy: { created_at: "asc" },
  });

  if (!negocio) {
    negocio = await prisma.negocio.create({
      data: {
        nombre: "Mi Negocio",
        moneda: "CUP",
      },
    });
  }

  return negocio;
};

export const actualizarNegocio = async (data: {
  nombre?: string;
  nombreComercial?: string | null;
  direccion?: string | null;
  telefono?: string | null;
  moneda?: string;
}) => {
  const negocio = await obtenerNegocio();

  return prisma.negocio.update({
    where: { id: negocio.id },
    data: {
      nombre: data.nombre,
      nombre_comercial: data.nombreComercial,
      direccion: data.direccion,
      telefono: data.telefono,
      moneda: data.moneda,
    },
  });
};
