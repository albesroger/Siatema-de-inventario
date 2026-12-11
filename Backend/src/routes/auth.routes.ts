import { Router } from "express";

import {
  cambiarPassword,
  login,
  logout,
  me,
  setup,
  setupStatus,
} from "../controllers/auth.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import { loginLimiter, setupLimiter } from "../middlewares/rateLimit.middleware.js";
import { validate } from "../middlewares/validate.js";
import {
  cambiarPasswordSchema,
  loginSchema,
  setupSchema,
} from "../schemas/auth.schema.js";

const router = Router();

router.get("/setup-status", setupStatus);

router.post("/setup", setupLimiter, validate(setupSchema), setup);

router.post("/login", loginLimiter, validate(loginSchema), login);

router.post("/logout", logout);

router.get("/me", authenticate, me);

router.put(
  "/password",
  authenticate,
  validate(cambiarPasswordSchema),
  cambiarPassword,
);

export default router;
