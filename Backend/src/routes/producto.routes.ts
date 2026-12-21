import { Router } from "express";
import { ProductoController } from "../controllers/producto.controller.js";
import {
  crearProductoSchema,
  actualizarProductoSchema,
} from "../schemas/producto.schema.js";
import {
  buscarProductosSchema,
} from "../schemas/paginacion.schema.js";
import { validate, validarParamId, validateQuery } from "../middlewares/validate.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import { authorize } from "../middlewares/role.middleware.js";

const router = Router();

const controller = new ProductoController();

// Rutas estáticas primero para evitar que router.param("id") las
// intercepte (por ejemplo /bajo-stock).
router.get(
  "/bajo-stock",
  authenticate,
  controller.obtenerBajoStock.bind(controller),
);

router.param("id", validarParamId());

router.post(
  "/",
  authenticate,
  validate(crearProductoSchema),
  controller.crear.bind(controller),
);

router.get(
  "/",
  authenticate,
  validateQuery(buscarProductosSchema),
  controller.obtenerTodos.bind(controller),
);

router.get(
  "/bajo-stock",
  authenticate,
  controller.obtenerBajoStock.bind(controller),
);

router.get("/:id", authenticate, controller.obtenerPorId.bind(controller));

router.put(
  "/:id",
  authenticate,
  authorize("ADMINISTRADOR"),
  validate(actualizarProductoSchema),
  controller.actualizar.bind(controller),
);

router.patch(
  "/:id/reactivar",
  authenticate,
  authorize("ADMINISTRADOR"),
  controller.reactivar.bind(controller),
);

router.delete(
  "/:id",
  authenticate,
  authorize("ADMINISTRADOR"),
  controller.eliminar.bind(controller),
);

export default router;
