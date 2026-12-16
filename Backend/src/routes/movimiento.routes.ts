import { Router } from "express";

import { MovimientoController } from "../controllers/movimiento.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import { validateQuery } from "../middlewares/validate.js";
import { buscarMovimientosSchema } from "../schemas/paginacion.schema.js";

const router = Router();

const controller = new MovimientoController();

router.use(authenticate);

router.get(
  "/",
  validateQuery(buscarMovimientosSchema),
  controller.listar.bind(controller),
);

export default router;
