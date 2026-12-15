export interface Negocio {
  id: string;
  nombre: string;
  nombreComercial: string | null;
  direccion?: string | null;
  telefono?: string | null;
  moneda: string;
}

export interface Usuario {
  id: string;
  nombre: string;
  username: string;
  rol: string;
  negocio: Negocio;
}

export interface LoginResponse {
  token: string;
  usuario: Usuario;
}

export interface LoginRequest {
  username: string;
  password: string;
}
