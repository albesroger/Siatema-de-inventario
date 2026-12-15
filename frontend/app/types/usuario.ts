export type RolUsuario = "ADMINISTRADOR" | "VENDEDOR";

export type EstadoUsuario = "ACTIVO" | "INACTIVO";

export interface UsuarioAdmin {
  id: string;
  nombre: string;
  username: string;
  rol: RolUsuario;
  estado: EstadoUsuario;
  ultimoAccesoAt: string | null;
  createdAt: string;
  updatedAt: string;
}
