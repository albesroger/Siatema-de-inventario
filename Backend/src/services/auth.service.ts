import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";

import { prisma } from "../config/database.js";
import { generarToken } from "../config/jwt.js";
import {
  CambiarPasswordInput,
  LoginInput,
  SetupInput,
} from "../schemas/auth.schema.js";
import { transaccionSerializada } from "../utils/transaccion.js";
import { obtenerNegocio } from "./negocio.service.js";

type NegocioPublico = {
  id: string;
  nombre: string;
  nombreComercial: string | null;
  moneda: string;
};

const negocioPublico = (negocio: {
  id: string;
  nombre: string;
  nombre_comercial: string | null;
  moneda: string;
}): NegocioPublico => ({
  id: negocio.id,
  nombre: negocio.nombre,
  nombreComercial: negocio.nombre_comercial,
  moneda: negocio.moneda,
});

const usuarioPublico = (
  usuario: {
    id: string;
    nombre: string;
    username: string;
    rol: string;
  },
  negocio: {
    id: string;
    nombre: string;
    nombre_comercial: string | null;
    moneda: string;
  },
) => ({
  id: usuario.id,
  nombre: usuario.nombre,
  username: usuario.username,
  rol: usuario.rol,
  negocio: negocioPublico(negocio),
});

const respuestaSesion = (
  usuario: {
    id: string;
    nombre: string;
    username: string;
    rol: string;
    sesionVersion: number;
  },
  negocio: {
    id: string;
    nombre: string;
    nombre_comercial: string | null;
    moneda: string;
  },
) => ({
  token: generarToken({
    usuarioId: usuario.id,
    rol: usuario.rol,
    sesionVersion: usuario.sesionVersion,
  }),
  usuario: usuarioPublico(usuario, negocio),
});

export const requiereConfiguracion = async (): Promise<boolean> => {
  const administradores = await prisma.usuario.count({
    where: {
      rol: "ADMINISTRADOR",
      estado: "ACTIVO",
    },
  });

  return administradores === 0;
};

const encontrarUsuarioParaLogin = (username: string) =>
  prisma.usuario.findUnique({
    where: { username },
  });

export const me = async (usuarioId: string) => {
  const usuario = await prisma.usuario.findFirst({
    where: {
      id: usuarioId,
      estado: "ACTIVO",
    },
  });

  if (!usuario) {
    return null;
  }

  const negocio = await obtenerNegocio();

  return usuarioPublico(usuario, negocio);
};

export const login = async (data: LoginInput) => {
  // ========================================================
  // 1. BUSCAR USUARIO
  // ========================================================

  const usuario = await encontrarUsuarioParaLogin(data.username);

  if (!usuario) {
    throw new Error("Usuario o contraseña incorrectos");
  }

  // ========================================================
  // 2. VALIDAR ESTADO
  // ========================================================

  if (usuario.estado !== "ACTIVO") {
    throw new Error("El usuario está inactivo");
  }

  // ========================================================
  // 3. VERIFICAR PASSWORD
  // ========================================================

  const passwordCorrecta = await bcrypt.compare(
    data.password,
    usuario.passwordHash,
  );

  if (!passwordCorrecta) {
    throw new Error("Usuario o contraseña incorrectos");
  }

  // ========================================================
  // 4. ACTUALIZAR ÚLTIMO ACCESO
  // ========================================================

  await prisma.usuario.update({
    where: {
      id: usuario.id,
    },
    data: {
      ultimoAccesoAt: new Date(),
    },
  });

  // ========================================================
  // 5. RESPUESTA
  // ========================================================

  const negocio = await obtenerNegocio();

  return respuestaSesion(usuario, negocio);
};

/**
 * Configuración inicial: solo se permite cuando no existe ningún
 * administrador activo. Sirve para que una instalación nueva no tenga
 * contraseñas por defecto conocidas.
 */
export const setup = async (data: SetupInput) => {
  const passwordHash = await bcrypt.hash(data.password, 12);

  const resultado = await transaccionSerializada(async (tx) => {
    const administradores = await tx.usuario.count({
      where: {
        rol: "ADMINISTRADOR",
        estado: "ACTIVO",
      },
    });

    if (administradores > 0) {
      throw new Error("La configuración inicial ya fue completada");
    }

    let negocio = await tx.negocio.findFirst({
      orderBy: { created_at: "asc" },
    });

    if (!negocio) {
      negocio = await tx.negocio.create({
        data: {
          nombre: data.negocioNombre?.trim() || "Mi Negocio",
          moneda: "CUP",
        },
      });
    } else if (data.negocioNombre && negocio.nombre === "Mi Negocio") {
      // La BD empaquetada crea un negocio genérico. En la configuración
      // inicial permitimos poner el nombre real.
      negocio = await tx.negocio.update({
        where: { id: negocio.id },
        data: { nombre: data.negocioNombre.trim() },
      });
    }

    const existe = await tx.usuario.findUnique({
      where: { username: data.username },
      select: { id: true },
    });

    if (existe) {
      throw new Error("El username ya está en uso");
    }

    const dispositivo = await tx.dispositivo.findFirst({
      select: { id: true },
    });

    if (!dispositivo) {
      await tx.dispositivo.create({
        data: {
          nombre: "Caja principal",
          identificador: `desktop-${randomUUID()}`,
          tipo: "DESKTOP",
          estado: "ACTIVO",
        },
      });
    }

    const usuario = await tx.usuario.create({
      data: {
        nombre: data.nombre,
        username: data.username,
        passwordHash,
        rol: "ADMINISTRADOR",
        estado: "ACTIVO",
      },
    });

    return { usuario, negocio };
  });

  return respuestaSesion(resultado.usuario, resultado.negocio);
};

export const cambiarPassword = async (
  usuarioId: string,
  data: CambiarPasswordInput,
) => {
  const usuario = await prisma.usuario.findFirst({
    where: {
      id: usuarioId,
      estado: "ACTIVO",
    },
  });

  if (!usuario) {
    throw new Error("Usuario no encontrado");
  }

  const passwordCorrecta = await bcrypt.compare(
    data.passwordActual,
    usuario.passwordHash,
  );

  if (!passwordCorrecta) {
    throw new Error("La contraseña actual no es correcta");
  }

  const passwordHash = await bcrypt.hash(data.passwordNueva, 12);

  // Cambiar la contraseña invalida cualquier otra sesión abierta. La sesión
  // actual recibe un token nuevo para no tener que volver a iniciar sesión.
  const actualizado = await prisma.usuario.update({
    where: { id: usuario.id },
    data: {
      passwordHash,
      sesionVersion: { increment: 1 },
    },
  });

  const negocio = await obtenerNegocio();

  return respuestaSesion(actualizado, negocio);
};
