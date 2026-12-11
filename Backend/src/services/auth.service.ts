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

const usuarioPublico = (usuario: {
  id: string;
  nombre: string;
  username: string;
  rol: string;
  negocioId: string;
  negocio: {
    id: string;
    nombre: string;
    nombre_comercial: string | null;
    moneda: string;
  };
}) => ({
  id: usuario.id,
  nombre: usuario.nombre,
  username: usuario.username,
  rol: usuario.rol,
  negocioId: usuario.negocioId,
  negocio: {
    id: usuario.negocio.id,
    nombre: usuario.negocio.nombre,
    nombreComercial: usuario.negocio.nombre_comercial,
    moneda: usuario.negocio.moneda,
  },
});

const respuestaSesion = (usuario: Parameters<typeof usuarioPublico>[0]) => ({
  token: generarToken({
    usuarioId: usuario.id,
    negocioId: usuario.negocioId,
    rol: usuario.rol,
  }),
  usuario: usuarioPublico(usuario),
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
  prisma.usuario.findFirst({
    where: { username },
    include: {
      negocio: {
        select: {
          id: true,
          nombre: true,
          nombre_comercial: true,
          moneda: true,
        },
      },
    },
  });

export const me = async (usuarioId: string, negocioId: string) => {
  const usuario = await prisma.usuario.findFirst({
    where: {
      id: usuarioId,
      negocioId,
      estado: "ACTIVO",
    },
    include: {
      negocio: {
        select: {
          id: true,
          nombre: true,
          nombre_comercial: true,
          moneda: true,
        },
      },
    },
  });

  if (!usuario) {
    return null;
  }

  return usuarioPublico(usuario);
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

  return respuestaSesion(usuario);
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

    const existe = await tx.usuario.findFirst({
      where: {
        negocioId: negocio.id,
        username: data.username,
      },
      select: { id: true },
    });

    if (existe) {
      throw new Error("El username ya está en uso");
    }

    const dispositivo = await tx.dispositivo.findFirst({
      where: { negocioId: negocio.id },
      select: { id: true },
    });

    if (!dispositivo) {
      await tx.dispositivo.create({
        data: {
          negocioId: negocio.id,
          nombre: "Caja principal",
          identificador: `desktop-${randomUUID()}`,
          tipo: "DESKTOP",
          estado: "ACTIVO",
        },
      });
    }

    const usuario = await tx.usuario.create({
      data: {
        negocioId: negocio.id,
        nombre: data.nombre,
        username: data.username,
        passwordHash,
        rol: "ADMINISTRADOR",
        estado: "ACTIVO",
      },
      include: {
        negocio: {
          select: {
            id: true,
            nombre: true,
            nombre_comercial: true,
            moneda: true,
          },
        },
      },
    });

    return usuario;
  });

  return respuestaSesion(resultado);
};

export const cambiarPassword = async (
  usuarioId: string,
  negocioId: string,
  data: CambiarPasswordInput,
): Promise<void> => {
  const usuario = await prisma.usuario.findFirst({
    where: {
      id: usuarioId,
      negocioId,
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

  await prisma.usuario.update({
    where: { id: usuario.id },
    data: { passwordHash },
  });
};
