import { Router } from "express";

import { actualizar, obtener } from "../controllers/negocio.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import { authorize } from "../middlewares/role.middleware.js";
import { validate } from "../middlewares/validate.js";
import { actualizarNegocioSchema } from "../schemas/negocio.schema.js";

const router = Router();

router.get("/", authenticate, obtener);

router.put(
  "/",
  authenticate,
  authorize("ADMINISTRADOR"),
  validate(actualizarNegocioSchema),
  actualizar,
);

export default router;
