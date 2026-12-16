import { Router } from "express";

import {
  crear,
  listar,
  obtenerPorId,
  anular,
} from "../controllers/salida.controller.js";
import {
  crearSalidaSchema,
  anularSalidaSchema,
} from "../schemas/salida.schema.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import { validate, validarParamId, validateQuery } from "../middlewares/validate.js";
import { buscarOperacionesSchema } from "../schemas/paginacion.schema.js";

const router = Router();

router.param("id", validarParamId());

router.post(
  "/",
  authenticate,
  validate(crearSalidaSchema),
  crear,
);

router.get(
  "/",
  authenticate,
  validateQuery(buscarOperacionesSchema),
  listar,
);

router.get("/:id", authenticate, obtenerPorId);

router.post(
  "/:id/anular",
  authenticate,
  validate(anularSalidaSchema),
  anular,
);

export default router;
