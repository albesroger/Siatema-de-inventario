import bcrypt from "bcryptjs";
import { prisma } from "../config/database.js";

export const crearUsuario = async (data: {
  nombre: string;
  username: string;
  password: string;
  rol: "ADMINISTRADOR" | "VENDEDOR";
  estado: "ACTIVO" | "INACTIVO";
}) => {
  // ========================================================
  // 1. VERIFICAR USERNAME
  // ========================================================

  const usuarioExistente = await prisma.usuario.findFirst({
    where: {
      username: data.username,
    },
  });

  if (usuarioExistente) {
    throw new Error("El username ya existe");
  }

  // ========================================================
  // 2. HASH PASSWORD
  // ========================================================

  const passwordHash = await bcrypt.hash(data.password, 12);

  // ========================================================
  // 3. CREAR USUARIO
  // ========================================================

  const usuario = await prisma.usuario.create({
    data: {
      nombre: data.nombre,
      username: data.username,
      passwordHash,
      rol: data.rol,
      estado: data.estado,
    },

    select: {
      id: true,
      nombre: true,
      username: true,
      rol: true,
      estado: true,
      ultimoAccesoAt: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return usuario;
};

export const listarUsuarios = async () => {
  return prisma.usuario.findMany({
    select: {
      id: true,
      nombre: true,
      username: true,
      rol: true,
      estado: true,
      ultimoAccesoAt: true,
      createdAt: true,
      updatedAt: true,
    },

    orderBy: {
      createdAt: "desc",
    },
  });
};

export const obtenerUsuarioPorId = async (id: string) => {
  const usuario = await prisma.usuario.findFirst({
    where: {
      id,
    },

    select: {
      id: true,
      nombre: true,
      username: true,
      rol: true,
      estado: true,
      ultimoAccesoAt: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!usuario) {
    throw new Error("Usuario no encontrado");
  }

  return usuario;
};

export const actualizarUsuario = async (
  id: string,
  data: {
    nombre?: string;
    username?: string;
    password?: string;
    rol?: "ADMINISTRADOR" | "VENDEDOR";
    estado?: "ACTIVO" | "INACTIVO";
  },
) => {
  const usuario = await prisma.usuario.findFirst({
    where: {
      id,
    },
  });

  if (!usuario) {
    throw new Error("Usuario no encontrado");
  }

  // No permitir que la instalación se quede sin administradores activos.
  const dejaDeSerAdminActivo =
    usuario.rol === "ADMINISTRADOR" &&
    usuario.estado === "ACTIVO" &&
    (data.rol === "VENDEDOR" || data.estado === "INACTIVO");

  if (dejaDeSerAdminActivo) {
    const administradoresActivos = await prisma.usuario.count({
      where: {
        rol: "ADMINISTRADOR",
        estado: "ACTIVO",
      },
    });

    if (administradoresActivos <= 1) {
      throw new Error(
        "Debe existir al menos un administrador activo en el sistema",
      );
    }
  }

  if (data.username && data.username !== usuario.username) {
    const existente = await prisma.usuario.findFirst({
      where: {
        username: data.username,
        NOT: {
          id,
        },
      },
    });

    if (existente) {
      throw new Error("El username ya está siendo utilizado");
    }
  }

  const updateData: {
    nombre?: string;
    username?: string;
    passwordHash?: string;
    rol?: "ADMINISTRADOR" | "VENDEDOR";
    estado?: "ACTIVO" | "INACTIVO";
    sesionVersion?: { increment: number };
  } = {};

  let revocarSesiones = false;

  if (data.nombre !== undefined) {
    updateData.nombre = data.nombre;
  }

  if (data.username !== undefined) {
    updateData.username = data.username;
  }

  if (data.password !== undefined) {
    updateData.passwordHash = await bcrypt.hash(data.password, 12);
    revocarSesiones = true;
  }

  if (data.rol !== undefined) {
    updateData.rol = data.rol;

    if (data.rol !== usuario.rol) {
      revocarSesiones = true;
    }
  }

  if (data.estado !== undefined) {
    updateData.estado = data.estado;

    if (data.estado !== usuario.estado) {
      revocarSesiones = true;
    }
  }

  // Revocar tokens emitidos antes del cambio de contraseña, rol o estado.
  if (revocarSesiones) {
    updateData.sesionVersion = { increment: 1 };
  }

  return prisma.usuario.update({
    where: {
      id,
    },

    data: updateData,

    select: {
      id: true,
      nombre: true,
      username: true,
      rol: true,
      estado: true,
      ultimoAccesoAt: true,
      createdAt: true,
      updatedAt: true,
    },
  });
};
