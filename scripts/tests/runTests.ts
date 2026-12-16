import { test, describe } from "node:test";
import strictAuth from "./auth.test.js";
import strictCaja from "./caja.test.js";

describe("autenticación y usuarios", () => {
  test("login, revocación de sesiones, roles y último admin", async () => {
    await strictAuth();
  });
});

describe("cierre de caja", () => {
  test("abrir, vender, cerrar, bloqueos y diferencias", async () => {
    await strictCaja();
  });
});
