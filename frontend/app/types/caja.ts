export interface UsuarioResumen {
  id: string;
  nombre: string;
  username: string;
}

export type EstadoCierre = "ABIERTA" | "CERRADA";

export type MetodoPagoCierre =
  | "EFECTIVO"
  | "TRANSFERENCIA"
  | "TARJETA"
  | "OTRO";

export interface CierreCaja {
  id: string;
  dia: string;
  estado: EstadoCierre;
  fondoInicial: string;
  totalEfectivo: string;
  totalOtros: string;
  totalVentas: string;
  cantidadVentas: number;
  cantidadAnuladas: number;
  totalAnulado: string;
  efectivoContado: string | null;
  efectivoEsperado: string | null;
  diferencia: string | null;
  observaciones: string | null;
  observacionesCierre: string | null;
  abiertaAt: string;
  cerradaAt: string | null;
  usuarioApertura: UsuarioResumen;
  usuarioCierre: UsuarioResumen | null;
}

export interface EstadoCaja {
  estado: "ABIERTA" | "CERRADA" | "SIN_ABRIR";
  cierre: CierreCaja | null;
  fondoInicialSugerido: string | null;
}

export interface VentaDeCierre {
  id: string;
  numero: string;
  total: string;
  metodoPago: MetodoPagoCierre;
  estado: "COMPLETADA" | "ANULADA";
  createdAt: string;
  usuario: UsuarioResumen;
}

export interface CierreCajaDetalle extends CierreCaja {
  ventas: VentaDeCierre[];
}
