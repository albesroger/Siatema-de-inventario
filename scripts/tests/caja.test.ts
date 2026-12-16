import { strict as assert } from "node:assert";
import { startTestBackend, check } from "./helpers.js";

export default async function () {
  const { req, stop } = await startTestBackend();

  try {
    const r1 = await req("POST", "/auth/login", {
      username: "admin",
      password: "Test1234",
    });
    assert(r1.status === 200, "login admin");
    const admin = (r1.data as any).data.token;

    // Crear categoría/producto/entrada/dispositivo para poder vender
    const rCat = await req("POST", "/categorias", { nombre: "Bebidas" }, admin);
    assert(rCat.status === 201, "crear categoría");
    const cat = (rCat.data as any).data.id;

    const rProd = await req(
      "POST",
      "/productos",
      { categoriaId: cat, codigo: "T-1", nombre: "Té", unidadMedida: "UNIDAD", precioCompra: 1, precioVenta: 3 },
      admin,
    );
    assert(rProd.status === 201, "crear producto");
    const prod = (rProd.data as any).data.id;

    const rDisp = await req("GET", "/dispositivos", undefined, admin);
    assert(rDisp.status === 200, "listar dispositivos");
    const disp = (rDisp.data as any).data[0].id;

    const rEnt = await req(
      "POST",
      "/entradas",
      { dispositivoId: disp, descuento: 0, detalles: [{ productoId: prod, cantidad: 20, costoUnitario: 1, descuento: 0 }] },
      admin,
    );
    assert(rEnt.status === 201, "entrada");

    // 1. Estado inicial SIN_ABRIR
    const r2 = await req("GET", "/cierre-caja/actual", undefined, admin);
    check("estado inicial SIN_ABRIR", r2.status === 200 && (r2.data as any).data?.estado === "SIN_ABRIR", r2.data);
    check("fondo sugerido nulo al inicio", (r2.data as any).data?.fondoInicialSugerido === null, r2.data);

    // 2. Venta sin caja abierta bloqueada
    const r3 = await req(
      "POST",
      "/ventas",
      { dispositivoId: disp, metodoPago: "EFECTIVO", detalles: [{ productoId: prod, cantidad: 1 }] },
      admin,
    );
    check("venta bloqueada sin caja", r3.status === 400 && /caja/i.test((r3.data as any)?.message ?? ""), r3);

    // 3. Abrir caja
    const r4 = await req("POST", "/cierre-caja/abrir", { fondoInicial: 100 }, admin);
    check("abrir caja", r4.status === 201 && (r4.data as any).data?.estado === "ABIERTA", r4.data);
    const cierre = (r4.data as any).data.id;

    // 4. Segunda apertura bloqueada
    const r5 = await req("POST", "/cierre-caja/abrir", { fondoInicial: 50 }, admin);
    check("segunda apertura bloqueada", r5.status === 400, r5);

    // 5. Crear vendedor y vender
    const rU = await req(
      "POST",
      "/usuarios",
      { nombre: "Vendedor", username: "vendedorCaja", password: "Vendedor1234", rol: "VENDEDOR", estado: "ACTIVO" },
      admin,
    );
    const vendedorId = (rU.data as any).data.id;
    const rL = await req("POST", "/auth/login", { username: "vendedorCaja", password: "Vendedor1234" });
    const vendedor = (rL.data as any).data.token;

    const rV1 = await req(
      "POST",
      "/ventas",
      { dispositivoId: disp, metodoPago: "EFECTIVO", detalles: [{ productoId: prod, cantidad: 3 }] },
      vendedor,
    );
    check("vendedor vende con caja abierta", rV1.status === 201 && (rV1.data as any).data?.cierreId === cierre, rV1.data);

    const rV2 = await req(
      "POST",
      "/ventas",
      { dispositivoId: disp, metodoPago: "TRANSFERENCIA", detalles: [{ productoId: prod, cantidad: 2 }] },
      vendedor,
    );
    check("venta transferencia", rV2.status === 201, rV2);

    // 6. Vendedor no puede cerrar
    const r6 = await req("POST", `/cierre-caja/${cierre}/cerrar`, { efectivoContado: 100 }, vendedor);
    check("vendedor no puede cerrar (403)", r6.status === 403, r6);

    // 7. Estado en vivo: totales
    const r7 = await req("GET", "/cierre-caja/actual", undefined, admin);
    const d7 = (r7.data as any).data;
    check("estado ABIERTA con totales", d7.estado === "ABIERTA" && d7.cierre.totalEfectivo === "9" && d7.cierre.totalOtros === "6" && d7.cierre.totalVentas === "15", d7);
    check("efectivo esperado 109", d7.cierre.efectivoEsperado === "109", d7.cierre.efectivoEsperado);

    // 8. Cerrar con diferencia
    const r8 = await req("POST", `/cierre-caja/${cierre}/cerrar`, { efectivoContado: 125, observaciones: "Faltan 5" }, admin);
    check("cerrar caja", r8.status === 200 && (r8.data as any).data?.estado === "CERRADA", r8.data);
    const d8 = (r8.data as any).data;
    check("snapshot diferencia 16", d8.diferencia === "16" && d8.efectivoEsperado === "109", d8);

    // 9. Venta bloqueada tras cierre
    const r9 = await req(
      "POST",
      "/ventas",
      { dispositivoId: disp, metodoPago: "EFECTIVO", detalles: [{ productoId: prod, cantidad: 1 }] },
      admin,
    );
    check("venta bloqueada tras cierre", r9.status === 400, r9);

    // 10. Anular venta de caja cerrada bloqueada
    const ventaEfectivo = (rV1.data as any).data.id;
    const r10 = await req("PATCH", `/ventas/${ventaEfectivo}/anular`, { motivo: "Prueba" }, admin);
    check("anular venta de caja cerrada bloqueada", r10.status === 400 && /cerrada/i.test((r10.data as any)?.message ?? ""), r10);

    // 11. Estado tras cierre: cerrado y fondo sugerido = contado
    const r11 = await req("GET", "/cierre-caja/actual", undefined, admin);
    check("estado CERRADA", (r11.data as any).data?.estado === "CERRADA", r11.data);
    check("fondo sugerido = contado", (r11.data as any).data?.fondoInicialSugerido === "125", r11.data);

    // 12. Historial y detalle
    const r12 = await req("GET", "/cierre-caja", undefined, admin);
    check("historial", r12.status === 200 && (r12.data as any).data.length === 1, r12.data);
    const r13 = await req("GET", `/cierre-caja/${cierre}`, undefined, admin);
    check("detalle con ventas", r13.status === 200 && (r13.data as any).data?.ventas?.length === 2, r13.data);

    console.log("Caja test completado");
  } finally {
    stop();
  }
}
