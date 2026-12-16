import { strict as assert } from "node:assert";
import { startTestBackend, check } from "./helpers.js";

export default async function () {
  const { req, stop } = await startTestBackend();

  try {
    // 1. Login admin
    const r1 = await req("POST", "/auth/login", {
      username: "admin",
      password: "Test1234",
    });
    check("login admin", r1.status === 200 && typeof (r1.data as any)?.data?.token === "string", r1);
    const token1 = (r1.data as any).data.token;

    // 2. /auth/me con token inicial
    const r2 = await req("GET", "/auth/me", undefined, token1);
    check("me con token inicial", r2.status === 200 && (r2.data as any).data?.username === "admin", r2);

    // 3. Cambiar contraseña -> devuelve sesión nueva
    const r3 = await req(
      "PUT",
      "/auth/password",
      { passwordActual: "Test1234", passwordNueva: "Test567890" },
      token1,
    );
    check("cambiar password devuelve sesión nueva", r3.status === 200 && typeof (r3.data as any)?.data?.token === "string", r3);
    const token2 = (r3.data as any).data.token;

    // 4. Token anterior revocado
    const r4 = await req("GET", "/auth/me", undefined, token1);
    check("token anterior revocado (401)", r4.status === 401, r4);

    // 5. Token nuevo válido
    const r5 = await req("GET", "/auth/me", undefined, token2);
    check("token nuevo válido", r5.status === 200, r5);

    // 6. Crear vendedor
    const r6 = await req(
      "POST",
      "/usuarios",
      { nombre: "Vendedor", username: "vendedor", password: "Vendedor1234", rol: "VENDEDOR", estado: "ACTIVO" },
      token2,
    );
    check("crear vendedor", r6.status === 201, r6);
    const vendedorId = (r6.data as any).data.id;

    // 7. Login vendedor
    const r7 = await req("POST", "/auth/login", { username: "vendedor", password: "Vendedor1234" });
    check("login vendedor", r7.status === 200 && (r7.data as any).data?.usuario?.rol === "VENDEDOR", r7);
    const tokenV = (r7.data as any).data.token;

    // 8. Vendedor no puede PUT /negocio
    const r8 = await req("PUT", "/negocio", { nombre: "Hack" }, tokenV);
    check("vendedor 403 en /negocio", r8.status === 403, r8);

    // 9. Vendedor no puede GET /usuarios
    const r9 = await req("GET", "/usuarios", undefined, tokenV);
    check("vendedor 403 en /usuarios", r9.status === 403, r9);

    // 10. Desactivar vendedor -> su sesión se revoca
    const r10 = await req("PUT", `/usuarios/${vendedorId}`, { estado: "INACTIVO" }, token2);
    check("desactivar vendedor", r10.status === 200 && (r10.data as any).data?.estado === "INACTIVO", r10);
    const r11 = await req("GET", "/auth/me", undefined, tokenV);
    check("sesión vendedor revocada", r11.status === 401, r11);

    // 11. Reactivar vendedor, token viejo sigue revocado
    const r12 = await req("PUT", `/usuarios/${vendedorId}`, { estado: "ACTIVO" }, token2);
    check("reactivar vendedor", r12.status === 200, r12);
    const r13 = await req("GET", "/auth/me", undefined, tokenV);
    check("token viejo vendedor sigue revocado", r13.status === 401, r13);

    // 12. No dejar sin administradores activos
    const r14 = await req("PUT", "/usuarios/NO_EXISTE", { rol: "VENDEDOR" }, token2);
    // Simplificado: intentar poner al único admin como vendedor falla
    const meData = (r5.data as any).data;
    const r15 = await req("PUT", `/usuarios/${meData.id}`, { rol: "VENDEDOR" }, token2);
    check("protege último administrador", r15.status === 400, r15);

    // 13. Login con contraseña nueva de admin
    const r16 = await req("POST", "/auth/login", { username: "admin", password: "Test567890" });
    check("login con contraseña nueva", r16.status === 200, r16);

    console.log("Auth test completado");
  } finally {
    stop();
  }
}
