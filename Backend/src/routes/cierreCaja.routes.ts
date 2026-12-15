import { Router } from "express";

import { CierreCajaController } from "../controllers/cierreCaja.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import { authorize } from "../middlewares/role.middleware.js";
import { validate, validarParamId } from "../middlewares/validate.js";
import {
  abrirCierreSchema,
  cerrarCierreSchema,
} from "../schemas/cierreCaja.schema.js";

const router = Router();
const controller = new CierreCajaController();

router.param("id", validarParamId());

router.get("/actual", authenticate, controller.actual.bind(controller));

router.post(
  "/abrir",
  authenticate,
  validate(abrirCierreSchema),
  controller.abrir.bind(controller),
);

router.get(
  "/",
  authenticate,
  authorize("ADMINISTRADOR"),
  controller.listar.bind(controller),
);

router.get(
  "/:id",
  authenticate,
  authorize("ADMINISTRADOR"),
  controller.obtenerPorId.bind(controller),
);

router.post(
  "/:id/cerrar",
  authenticate,
  authorize("ADMINISTRADOR"),
  validate(cerrarCierreSchema),
  controller.cerrar.bind(controller),
);

export default router;
