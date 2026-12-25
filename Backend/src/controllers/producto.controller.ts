import { mensajeSeguro } from "../utils/errores.js";
import { Response } from "express";

import { AuthRequest } from "../middlewares/auth.middleware.js";
import {
  ProductoConMovimientosError,
  ProductoService,
} from "../services/producto.service.js";
import { serializeBigInt } from "../utils/bigint.js";

const productoService = new ProductoService();

export class ProductoController {
  // ========================================================
  // CREAR PRODUCTO
  // ========================================================

  async crear(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Usuario no autenticado",
        });
      }

      const producto = await productoService.crear(
        req.body,
        );

      return res.status(201).json({
        success: true,
        data: serializeBigInt(producto),
      });
    } catch (error) {
      console.error("Error al crear producto:", error);

      return res.status(400).json({
        success: false,
        message:
          mensajeSeguro(error, "Error al crear el producto"),
      });
    }
  }

  // ========================================================
  // LISTAR PRODUCTOS (con paginación y búsqueda)
  // ========================================================

  async obtenerTodos(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Usuario no autenticado",
        });
      }

      const {
        q,
        categoriaId,
        estado,
        page,
        limit,
        sortBy,
        sortDir,
      } = (req as any).validatedQuery as Record<string, string | undefined>;

      const resultado = await productoService.obtenerTodos({
        q,
        categoriaId,
        estado: estado === "ACTIVO" || estado === "INACTIVO" ? estado : undefined,
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined,
        sortBy: sortBy as string | undefined,
        sortDir: (sortDir === "asc" || sortDir === "desc"
          ? sortDir
          : undefined) as "asc" | "desc" | undefined,
      });

      return res.status(200).json({
        success: true,
        data: serializeBigInt(resultado.data),
        total: resultado.total,
        page: resultado.page,
        limit: resultado.limit,
        totalPages: resultado.totalPages,
      });
    } catch (error) {
      console.error("Error al obtener productos:", error);

      return res.status(500).json({
        success: false,
        message:
          mensajeSeguro(error, "Error al obtener los productos"),
      });
    }
  }

  // ========================================================
  // PRODUCTOS BAJO STOCK (para reposición)
  // ========================================================

  async obtenerBajoStock(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Usuario no autenticado",
        });
      }

      const productos = await productoService.obtenerBajoStock();

      return res.status(200).json({
        success: true,
        data: productos,
      });
    } catch (error) {
      console.error("Error al obtener productos bajo stock:", error);

      return res.status(500).json({
        success: false,
        message:
          mensajeSeguro(error, "Error al obtener productos bajo stock"),
      });
    }
  }

  // ========================================================
  // OBTENER PRODUCTO POR ID
  // ========================================================

  async obtenerPorId(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Usuario no autenticado",
        });
      }

      const { id } = req.params;

      if (typeof id !== "string") {
        return res.status(400).json({
          success: false,
          message: "El ID del producto es obligatorio",
        });
      }

      const producto = await productoService.obtenerPorId(
        id,
      );

      if (!producto) {
        return res.status(404).json({
          success: false,
          message: "Producto no encontrado",
        });
      }

      return res.status(200).json({
        success: true,
        data: serializeBigInt(producto),
      });
    } catch (error) {
      console.error("Error al obtener producto:", error);

      return res.status(500).json({
        success: false,
        message:
          mensajeSeguro(error, "Error al obtener el producto"),
      });
    }
  }

  // ========================================================
  // ACTUALIZAR PRODUCTO
  // ========================================================

  async actualizar(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Usuario no autenticado",
        });
      }

      const { id } = req.params;

      if (typeof id !== "string") {
        return res.status(400).json({
          success: false,
          message: "El ID del producto es obligatorio",
        });
      }

      const producto = await productoService.actualizar(
        id,
        req.body,
      );

      return res.status(200).json({
        success: true,
        data: serializeBigInt(producto),
      });
    } catch (error) {
      console.error("Error al actualizar producto:", error);

      return res.status(400).json({
        success: false,
        message:
          mensajeSeguro(error, "Error al actualizar el producto"),
      });
    }
  }

  // ========================================================
  // REACTIVAR PRODUCTO
  // ========================================================

  async reactivar(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Usuario no autenticado",
        });
      }

      const { id } = req.params;

      if (typeof id !== "string") {
        return res.status(400).json({
          success: false,
          message: "El ID del producto es obligatorio",
        });
      }

      const producto = await productoService.reactivar(id);

      return res.status(200).json({
        success: true,
        data: serializeBigInt(producto),
      });
    } catch (error) {
      console.error("Error al reactivar producto:", error);

      return res.status(400).json({
        success: false,
        message:
          mensajeSeguro(error, "Error al reactivar el producto"),
      });
    }
  }

  // ========================================================
  // ELIMINAR PRODUCTO
  // ========================================================

  async eliminar(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Usuario no autenticado",
        });
      }

      const { id } = req.params;

      if (typeof id !== "string") {
        return res.status(400).json({
          success: false,
          message: "El ID del producto es obligatorio",
        });
      }

      const producto = await productoService.eliminar(id);

      return res.status(200).json({
        success: true,
        data: serializeBigInt(producto),
      });
    } catch (error) {
      console.error("Error al eliminar producto:", error);

      if (error instanceof ProductoConMovimientosError) {
        return res.status(409).json({
          success: false,
          message: error.message,
          productoId: req.params.id,
          bloqueos: error.bloqueos,
        });
      }

      return res.status(400).json({
        success: false,
        message:
          mensajeSeguro(error, "Error al eliminar el producto"),
      });
    }
  }
}
