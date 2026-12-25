<script setup lang="ts">
definePageMeta({
  middleware: "auth",
});

import type {
  ApiResponse,
  Entrada,
  PaginatedResponse,
  Producto,
  Proveedor,
} from "~/types/producto";
import { useConfirm } from "~/composables/useConfirm";
import { formatearDinero } from "~/utils/dinero";
import { formatearCantidad } from "~/utils/stock";

const authStore = useAuthStore();
const { $api } = useNuxtApp();
const route = useRoute();
const { confirm: confirmar } = useConfirm();

const money = computed(() => ({
  format: (value: string | number | null | undefined) =>
    formatearDinero(value, authStore.moneda),
}));

const entradas = ref<Entrada[]>([]);
const entradasPending = ref(true);
const showDetailModal = ref(false);
const selectedEntrada = ref<Entrada | null>(null);

const filtroEstado = ref<"TODAS" | "COMPLETADA" | "ANULADA">("TODAS");

// ========================================================
// BÚSQUEDA Y PAGINACIÓN
// ========================================================

// Si se llega desde el aviso de eliminar un producto, la búsqueda
// viene precargada con su nombre (el backend filtra por producto).
const textoQuery = (v: unknown) =>
  Array.isArray(v) ? String(v[0] ?? "") : String(v ?? "");
const busqueda = ref(textoQuery(route.query.producto) || textoQuery(route.query.q));
const paginaActual = ref(1);
const limitePagina = ref(20);
const totalPaginas = ref(0);
const totalRegistros = ref(0);

// Producto enlazado desde el aviso de eliminar un producto. Es reactivo
// a la URL: si la query cambia estando ya en esta página (sin remontar),
// se sincroniza en lugar de quedarse con el valor del setup inicial.
const productoEnlazado = computed(
  () => textoQuery(route.query.producto) || textoQuery(route.query.q),
);

const limpiarFiltroProducto = () => {
  busqueda.value = "";
  navigateTo(route.path);
};

watch(
  () => route.query.producto,
  (v) => {
    const producto = textoQuery(v);
    if (producto && busqueda.value !== producto) {
      busqueda.value = producto;
    }
  },
);


const totalPagesArray = computed(() => {
  const paginas: number[] = [];
  for (let i = 1; i <= totalPaginas.value; i++) {
    paginas.push(i);
  }
  return paginas;
});

let temporizadorBusqueda: ReturnType<typeof setTimeout> | null = null;

const loadEntradas = async () => {
  entradasPending.value = true;
  try {
    const params: Record<string, string | number> = {
      page: paginaActual.value,
      limit: limitePagina.value,
      sortBy: "createdAt",
      sortDir: "desc",
    };

    if (busqueda.value) {
      params.q = busqueda.value;
    }

    if (filtroEstado.value !== "TODAS") {
      params.estado = filtroEstado.value;
    }

    const response = await $api<PaginatedResponse<Entrada>>("/entradas", {
      query: params,
    });

    entradas.value = response.data ?? [];
    totalRegistros.value = response.total;
    totalPaginas.value = response.totalPages;
  } catch (error: any) {
    console.error("Error al cargar entradas:", error);
    entradas.value = [];
  } finally {
    entradasPending.value = false;
  }
};

onMounted(async () => {
  loadEntradas();

  // Si se vino desde la lista de productos con acción "Reponer",
  // precargar el producto en el formulario de entrada.
  const productoId = route.query.reponerProducto;
  const productoNombre = route.query.reponerNombre;
  const sugeridoCompra = Number(route.query.reponerSugerido || 0);

  if (productoId && productoNombre) {
    productoParaReponer.value = {
      id: String(productoId),
      nombre: String(productoNombre),
      sugeridoCompra: sugeridoCompra > 0 ? sugeridoCompra : 1,
    };
  }
});

// Recarga al cambiar página o límite.
watch([paginaActual, limitePagina], () => {
  loadEntradas();
});

// Al cambiar el filtro de estado se vuelve a la página 1 y se recarga.
watch(filtroEstado, () => {
  if (paginaActual.value !== 1) {
    paginaActual.value = 1; // el watch de paginación recarga
  } else {
    loadEntradas();
  }
});

// Debounce para la búsqueda: reinicia a la página 1 y recarga.
watch(busqueda, () => {
  if (temporizadorBusqueda) clearTimeout(temporizadorBusqueda);
  temporizadorBusqueda = setTimeout(() => {
    if (paginaActual.value !== 1) {
      paginaActual.value = 1; // el watch de paginación recarga
    } else {
      loadEntradas();
    }
  }, 300);
});

const entradasVistas = computed(() => {
  const lista = entradas.value ?? [];
  if (filtroEstado.value === "TODAS") return lista;
  return lista.filter((e) => e.estado === filtroEstado.value);
});

const verDetalle = (entrada: Entrada) => {
  selectedEntrada.value = entrada;
  showDetailModal.value = true;
};

const closeDetailModal = () => {
  showDetailModal.value = false;
  selectedEntrada.value = null;
};

const anularEntrada = async (entrada: Entrada) => {
  const confirmed = await confirmar({
    title: "Anular entrada",
    message: `¿Anular la entrada #${entrada.numero.toString()}? Esta acción revertirá el stock de los productos.`,
    confirmText: "Anular entrada",
    variant: "danger",
  });

  if (!confirmed) return;

  try {
    // Obtener el dispositivo activo (preferentemente la caja principal)
    const dispositivos = await $api<ApiResponse<any[]>>("/dispositivos");
    const dispositivosActivos = dispositivos.data.filter(
      (d) => d.estado === "ACTIVO",
    );
    const dispositivo =
      dispositivosActivos.find(
        (d) => d.nombre?.trim().toLowerCase() === "caja principal",
      ) ?? dispositivosActivos[0];

    if (!dispositivo) {
      alert("No hay un dispositivo activo disponible para anular la entrada.");
      return;
    }

    await $api(`/entradas/${entrada.id}/anular`, {
      method: "PATCH",
      body: {
        dispositivoId: dispositivo.id,
      },
    });

    await loadEntradas();
    closeDetailModal();
  } catch (error: any) {
    alert(error?.data?.message || "No se pudo anular la entrada");
  }
};

const motivoLabels: Record<string, string> = {
  PRODUCTO_DANADO: "Producto dañado",
  PRODUCTO_VENCIDO: "Producto vencido",
  CONSUMO_INTERNO: "Consumo interno",
  PERDIDA: "Pérdida",
  ROBO: "Robo",
  MUESTRA: "Muestra",
  OTRO: "Otro",
};

const totalEntradas = computed(() => totalRegistros.value);
const entradasCompletadas = computed(
  () => (entradas.value ?? []).filter((e) => e.estado === "COMPLETADA").length,
);
const entradasAnuladas = computed(
  () => (entradas.value ?? []).filter((e) => e.estado === "ANULADA").length,
);

// ========================================================
// NUEVA ENTRADA
// ========================================================

const showNewEntradaModal = ref(false);
const dispositivosDisponibles = ref<{ id: string; nombre: string }[]>([]);
const proveedoresDisponibles = ref<Proveedor[]>([]);
const productosDisponibles = ref<Producto[]>([]);
const selectedDispositivoId = ref("");
const proveedorId = ref("");
const productoSeleccionadoId = ref("");
const cantidadEntrada = ref(1);
const costoUnitarioEntrada = ref(0);
const detallesEntrada = ref<
  {
    id: string;
    productoId: string;
    cantidad: number;
    costoUnitario: number;
  }[]
>([]);
const formMessage = ref("");
const productoParaReponer = ref<{
  id: string;
  nombre: string;
  sugeridoCompra: number;
} | null>(null);

const loadDispositivosEntrada = async () => {
  const response = await $api<
    ApiResponse<{ id: string; nombre: string; estado: string }[]>
  >("/dispositivos");
  dispositivosDisponibles.value = response.data.filter(
    (d) => d.estado === "ACTIVO",
  );

  // Por defecto usar la caja principal (o el primer dispositivo activo).
  const cajaPrincipal = dispositivosDisponibles.value.find(
    (d) => d.nombre.trim().toLowerCase() === "caja principal",
  );
  selectedDispositivoId.value =
    cajaPrincipal?.id ?? dispositivosDisponibles.value[0]?.id ?? "";
};

const loadProveedoresEntrada = async () => {
  const response = await $api<ApiResponse<Proveedor[]>>("/proveedores");
  proveedoresDisponibles.value = response.data.filter((p) => p.estado === "ACTIVO");
};

const loadProductosEntrada = async () => {
  // Cargar todos los productos activos recorriendo las páginas (máx. 100 por página).
  const productos: Producto[] = [];
  const limit = 100;
  let page = 1;
  let totalPages = 1;

  do {
    const response = await $api<PaginatedResponse<Producto>>("/productos", {
      query: { page, limit, estado: "ACTIVO" },
    });

    productos.push(...(response.data ?? []));
    totalPages = response.totalPages;
    page += 1;
  } while (page <= totalPages);

  productosDisponibles.value = productos.filter((p) => p.estado === "ACTIVO");

  // Si hay un producto para reponer, seleccionarlo automáticamente.
  if (productoParaReponer.value) {
    const producto = productosDisponibles.value.find(
      (p) => p.id === productoParaReponer.value?.id,
    );
    if (producto) {
      productoSeleccionadoId.value = producto.id;
      aplicarPrecioProducto(producto.id);
      cantidadEntrada.value = productoParaReponer.value.sugeridoCompra || 1;
      // No abrir el modal aquí; se abrirá desde openNewEntrada.
    }
  }
};

// Autocompleta el costo unitario con el precio de compra del producto.
const aplicarPrecioProducto = (productoId: string) => {
  const producto = productosDisponibles.value.find((p) => p.id === productoId);
  if (producto) {
    costoUnitarioEntrada.value = Number(producto.precioCompra) || 0;
  }
};

watch(productoSeleccionadoId, (id) => {
  if (id) aplicarPrecioProducto(id);
});

// Escáner de código de barras (USB tipo teclado)
const scanEntradaRef = ref<HTMLInputElement | null>(null);

watch(scanEntradaRef, (el) => {
  if (el) el.focus();
});

const scanEntradaInput = ref("");
const scanEntradaMsg = ref("");

const procesarScanEntrada = () => {
  const codigo = scanEntradaInput.value.trim();
  scanEntradaMsg.value = "";
  if (!codigo) return;

  const producto = productosDisponibles.value.find(
    (p) =>
      (p.codigoBarras && p.codigoBarras === codigo) ||
      p.codigo === codigo
  );

  if (!producto) {
    scanEntradaMsg.value = `No se encontró ningún producto con el código: ${codigo}`;
    scanEntradaInput.value = "";
    return;
  }

  productoSeleccionadoId.value = producto.id;
  // Mantener la cantidad que el usuario haya escrito (si es > 0), sino default a 1
  const currentQty = Number(cantidadEntrada.value);
  cantidadEntrada.value = currentQty > 0 ? currentQty : 1;
  aplicarPrecioProducto(producto.id);
  agregarProductoEntrada();
  scanEntradaInput.value = "";
  nextTick(() => scanEntradaRef.value?.focus());
};

const openNewEntrada = async () => {
  formMessage.value = "";
  detallesEntrada.value = [];
  proveedorId.value = "";
  selectedDispositivoId.value = "";
  showNewEntradaModal.value = true;

  try {
    await Promise.all([
      loadDispositivosEntrada(),
      loadProveedoresEntrada(),
      loadProductosEntrada(),
    ]);
  } catch (error: any) {
    formMessage.value =
      error?.data?.message ||
      error?.message ||
      "No se pudieron cargar los datos para la entrada.";
  }

  // Si venimos de "Reponer", agregar el producto automáticamente.
  if (productoParaReponer.value) {
    await nextTick();
    agregarProductoEntrada();
    productoParaReponer.value = null;
  }

  nextTick(() => scanEntradaRef.value?.focus());
};

const closeNewEntrada = () => {
  showNewEntradaModal.value = false;
  formMessage.value = "";
};

const agregarProductoEntrada = () => {
  formMessage.value = "";

  if (!productoSeleccionadoId.value) {
    formMessage.value = "Selecciona un producto.";
    return;
  }

  if (detallesEntrada.value.some((d) => d.productoId === productoSeleccionadoId.value)) {
    formMessage.value = "El producto ya está en la entrada.";
    return;
  }

  const cantidad = Number(cantidadEntrada.value);

  if (cantidad <= 0) {
    formMessage.value = "La cantidad debe ser mayor a 0.";
    return;
  }

  const costo = Number(costoUnitarioEntrada.value);

  if (costo < 0) {
    formMessage.value = "El costo unitario no puede ser negativo.";
    return;
  }

  detallesEntrada.value.push({
    id: crypto.randomUUID(),
    productoId: productoSeleccionadoId.value,
    cantidad,
    costoUnitario: costo,
  });

  productoSeleccionadoId.value = "";
  cantidadEntrada.value = 1;
  costoUnitarioEntrada.value = 0;
};

const eliminarDetalleEntrada = (id: string) => {
  detallesEntrada.value = detallesEntrada.value.filter((d) => d.id !== id);
};

const nombreProductoEntrada = (productoId: string) =>
  productosDisponibles.value.find((p) => p.id === productoId)?.nombre || "—";

const unidadProductoEntrada = (productoId: string) =>
  productosDisponibles.value.find((p) => p.id === productoId)?.unidadMedida;

const subtotalDetalleEntrada = (detalle: {
  cantidad: number;
  costoUnitario: number;
}) => Math.max(0, detalle.cantidad * detalle.costoUnitario);

const subtotalEntradas = computed(() =>
  detallesEntrada.value.reduce(
    (sum, detalle) => sum + subtotalDetalleEntrada(detalle),
    0,
  ),
);

const submitEntrada = async () => {
  formMessage.value = "";

  if (detallesEntrada.value.length === 0) {
    formMessage.value = "Agrega al menos un producto a la entrada.";
    return;
  }

  if (!selectedDispositivoId.value) {
    formMessage.value = "Selecciona un dispositivo.";
    return;
  }

  const payload = {
    proveedorId: proveedorId.value || undefined,
    dispositivoId: selectedDispositivoId.value,
    detalles: detallesEntrada.value.map((d) => ({
      productoId: d.productoId,
      cantidad: Number(d.cantidad),
      costoUnitario: Number(d.costoUnitario),
    })),
  };

  try {
    await $api("/entradas", {
      method: "POST",
      body: payload,
    });

    await loadEntradas();
    closeNewEntrada();
  } catch (error: any) {
    formMessage.value =
      error?.data?.message || error?.message || "No se pudo registrar la entrada";
  }
};
</script>

<template>
  <section class="space-y-4">
    
      <input
        v-model="busqueda"
        type="text"
        placeholder="Buscar proveedor o producto..."
        class="w-full sm:w-64"
      />
      <button type="button" class="btn-primary ml-3" @click="openNewEntrada">
        Nueva entrada
      </button>

    <div
      v-if="productoEnlazado"
      class="flex flex-wrap items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm text-blue-800"
    >
      <span>
        Mostrando registros del producto
        <strong>«{{ productoEnlazado }}»</strong>.
      </span>
      <button
        type="button"
        class="font-semibold text-blue-700 underline underline-offset-2 hover:text-blue-900"
        @click="limpiarFiltroProducto"
      >
        Ver todos
      </button>
    </div>

    <div class="grid gap-3 sm:gap-4 md:grid-cols-3">
      <div
        class="flex min-w-0 items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white px-3 py-2 shadow-card ring-1 ring-slate-900/5"
      >
        <p class="min-w-0 truncate text-[12px] font-bold uppercase tracking-[0.1em] text-slate-500">Total entradas:</p>
        <p class="shrink-0 text-xl font-extrabold tracking-tight text-slate-900 tabular-nums">{{ totalEntradas }}</p>
      </div>

      <div
        class="flex min-w-0 items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white px-3 py-2 shadow-card ring-1 ring-slate-900/5"
      >
        <p class="min-w-0 truncate text-[12px] font-bold uppercase tracking-[0.1em] text-slate-500">Completadas:</p>
        <p class="shrink-0 text-xl font-extrabold tracking-tight text-slate-900 tabular-nums">{{ entradasCompletadas }}</p>
      </div>

      <div
        class="flex min-w-0 items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white px-3 py-2 shadow-card ring-1 ring-slate-900/5"
      >
        <p class="min-w-0 truncate text-[12px] font-bold uppercase tracking-[0.1em] text-slate-500">Anuladas:</p>
        <p class="shrink-0 text-xl font-extrabold tracking-tight text-slate-900 tabular-nums">{{ entradasAnuladas }}</p>
      </div>
    </div>

    <div class="rounded-2xl bg-white px-4 py-3 shadow-card ring-1 ring-slate-900/5 ">
        <div class="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 class="text-lg font-bold tracking-tight text-slate-900">Listado de entradas</h2>
            <p class="mt-1 text-sm text-slate-500">
              Consulta el historial de entradas de inventario.
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-3">
            <div class="flex rounded-xl border border-slate-200 overflow-hidden">
              <button
                v-for="estado in ['TODAS', 'COMPLETADA', 'ANULADA']"
                :key="estado"
                type="button"
                :class="[
                  'px-3 py-1.5 text-sm font-medium transition',
                  filtroEstado === estado
                    ? 'bg-green-600 text-white'
                    : 'bg-white text-slate-600 hover:bg-slate-50',
                ]"
                @click="filtroEstado = estado as any"
              >
                {{
                  estado === "TODAS"
                    ? "Todas"
                    : estado === "COMPLETADA"
                    ? "Completadas"
                    : "Anuladas"
                }}
              </button>
            </div>
          </div>

          <div class="text-sm text-slate-500">
            {{
              entradasPending
                ? "Cargando entradas..."
                : `${totalRegistros} registros`
            }}
          </div>
        </div>

        <div class="mt-6 overflow-x-auto rounded-xl border border-slate-200">
          <table class="min-w-full divide-y divide-slate-200">
            <thead class="bg-slate-50/80">
              <tr
                class="text-left text-xs font-bold uppercase tracking-[0.08em] text-slate-500"
              >
                <th class="px-4 py-3">#</th>
                <th class="px-4 py-3">Proveedor</th>
                <th class="px-4 py-3">Total</th>
                <th class="px-4 py-3">Productos</th>
                <th class="px-4 py-3">Estado</th>
                <th class="px-4 py-3">Fecha</th>
                <th class="px-4 py-3 flex justify-center">Acciones</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr v-if="!entradasPending && entradasVistas.length === 0">
                <td colspan="7" class="px-4 py-10 text-center text-sm text-slate-500">
                  No hay entradas registradas todavía.
                </td>
              </tr>

              <tr
                v-for="entrada in entradasVistas"
                :key="entrada.id"
                class="align-center"
              >
                <td class="px-4 py-3">
                  <p class="font-medium text-slate-800 text-sm">
                    {{ entrada.numero.toString() }}
                  </p>
                </td>

                <td class="px-4 py-3 text-sm text-slate-600">
                  {{ entrada.proveedor?.nombre || "—" }}
                </td>

                <td class="px-4 py-2 text-sm text-slate-600 font-medium">
                  {{ money.format(Number(entrada.total)) }}
                </td>

                <td class="px-4 py-3 text-sm text-slate-600">
                  {{ entrada.detalles?.length ?? 0 }} items
                </td>

                <td class="px-4 py-2 text-sm text-slate-600 font-medium">
                  <span
                    :class="[
                      'inline-flex rounded-full px-2 py-1 text-xs font-medium',
                      entrada.estado === 'COMPLETADA'
                        ? 'bg-green-100 text-green-700 justify-center'
                        : 'bg-red-100 text-red-700 justify-center w-24',
                    ]"
                  >
                    {{ entrada.estado }}
                  </span>
                </td>

                <td class="px-4 py-3 text-sm text-slate-600">
                  {{ new Date(entrada.createdAt).toLocaleDateString("es-CU") }}
                </td>

                <td class="px-4 py-3">
                  <div class="flex flex-wrap gap-2">
                    <button
                      type="button"
                      class="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                      @click="verDetalle(entrada)"
                    >
                      Detalles
                    </button>

                    <button
                      v-if="entrada.estado === 'COMPLETADA'"
                      type="button"
                      class="rounded-lg border border-red-200/70 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                      @click="anularEntrada(entrada)"
                    >
                      Anular
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

    <!-- Modal: Nueva entrada -->
    <teleport to="body">
      <div
        v-if="showNewEntradaModal"
        class="fixed inset-0 z-50 flex items-center justify-center"
      >
        <div class="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" @click="closeNewEntrada"></div>

        <div
          class="relative w-full max-w-4xl max-h-[95vh] overflow-y-auto rounded-xl bg-white p-2.5 sm:p-5 shadow-2xl"
        >
          <div class="flex items-center justify-between">
            <h3 class="text-lg font-bold tracking-tight text-slate-900">Nueva entrada</h3>
            <button type="button" class="btn-close" @click="closeNewEntrada">✕</button>
          </div>

          <div class="mt-3 grid gap-2 md:grid-cols-2">
            <div>
              <label class="mb-1 block text-sm font-medium text-slate-700"
                >Dispositivo *</label
              >
              <select
                v-model="selectedDispositivoId"
                class="w-full rounded-xl border border-slate-300 px-2 py-1.5 outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100"
              >
                <option value="">Selecciona un dispositivo</option>
                <option
                  v-for="dispositivo in dispositivosDisponibles"
                  :key="dispositivo.id"
                  :value="dispositivo.id"
                >
                  {{ dispositivo.nombre }}
                </option>
              </select>
            </div>

            <div>
              <label class="mb-1 block text-sm font-medium text-slate-700"
                >Proveedor</label
              >
              <select
                v-model="proveedorId"
                class="w-full rounded-xl border border-slate-300 px-2 py-1.5 outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100"
              >
                <option value="">Sin proveedor</option>
                <option
                  v-for="proveedor in proveedoresDisponibles"
                  :key="proveedor.id"
                  :value="proveedor.id"
                >
                  {{ proveedor.nombre }}
                </option>
              </select>
            </div>
          </div>

          <div class="mt-3 rounded-xl border border-slate-200 p-2.5">
            <p class="text-sm font-semibold text-slate-700 mb-2">Agregar productos</p>

            <div class="mb-2 grid gap-2 grid-cols-1 md:grid-cols-2 items-start">
              <div class="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
                <label class="mb-1 block text-xs font-medium text-slate-600"
                  >Escáner de código de barras</label
                >
                <input
                  ref="scanEntradaRef"
                  v-model="scanEntradaInput"
                  type="text"
                  :autofocus="true"
                  class="w-full"
                  placeholder="Escanea un código de barras y presiona Enter..."
                  @keydown.enter="procesarScanEntrada"
                />
                <p v-if="scanEntradaMsg" class="mt-0.5 text-xs text-red-600">
                  {{ scanEntradaMsg }}
                </p>
                <p v-else class="mt-0.5 text-xs text-slate-500">
                  Escanea el código del producto para agregarlo automáticamente al detalle.
                </p>
              </div>

              <div class="space-y-2">
                <div>
                  <select
                    v-model="productoSeleccionadoId"
                    class="w-full rounded-xl border border-slate-300 px-2 py-1.5 outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100"
                  >
                    <option value="">Selecciona un producto</option>
                    <option
                      v-for="producto in productosDisponibles"
                      :key="producto.id"
                      :value="producto.id"
                    >
                      {{ producto.nombre }}
                    </option>
                  </select>
                  <p class="mt-0.5 text-xs font-medium text-slate-500">Producto</p>
                </div>

                <div class="grid gap-2 grid-cols-1 sm:grid-cols-2 items-start">
                  <div>
                    <input
                      v-model.number="cantidadEntrada"
                      type="number"
                      min="1"
                      step="0.001"
                      placeholder="Cantidad"
                      class="w-full rounded-xl border border-slate-300 px-2 py-1.5 outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100"
                    />
                    <p class="mt-0.5 text-xs font-medium text-slate-500">Cantidad</p>
                  </div>

                  <div>
                    <input
                      v-model.number="costoUnitarioEntrada"
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Costo unitario"
                      class="w-full rounded-xl border border-slate-300 px-2 py-1.5 outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100"
                    />
                    <p class="mt-0.5 text-xs font-medium text-slate-500">Costo unitario</p>
                  </div>
                </div>

                <button
                  type="button"
                  class="btn-primary w-full"
                  @click="agregarProductoEntrada"
                >
                  Agregar
                </button>
              </div>
            </div>
          </div>

          <div class="mt-3">
            <p class="text-sm font-semibold text-slate-700 mb-2">Detalles</p>

            <div class="overflow-x-auto rounded-xl border border-slate-200">
              <table class="min-w-full divide-y divide-slate-200">
                <thead class="bg-slate-50/80">
                  <tr class="text-left text-xs font-bold uppercase tracking-[0.08em] text-slate-500">
                    <th class="px-3 py-2">Producto</th>
                    <th class="px-3 py-2">Cantidad</th>
                    <th class="px-3 py-2">Costo unit.</th>
                    <th class="px-3 py-2">Subtotal</th>
                    <th class="px-3 py-2"></th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 bg-white">
                  <tr v-if="detallesEntrada.length === 0">
                    <td colspan="5" class="px-3 py-4 text-center text-sm text-slate-500">
                      No hay productos agregados todavía.
                    </td>
                  </tr>
                  <tr v-for="detalle in detallesEntrada" :key="detalle.id">
                    <td class="px-3 py-1.5 text-sm text-slate-800">
                      {{ nombreProductoEntrada(detalle.productoId) }}
                    </td>
                    <td class="px-3 py-1.5 text-sm text-slate-600">
                      {{
                        formatearCantidad(
                          detalle.cantidad,
                          unidadProductoEntrada(detalle.productoId),
                        )
                      }}
                    </td>
                    <td class="px-3 py-1.5 text-sm text-slate-600">
                      {{ money.format(Number(detalle.costoUnitario)) }}
                    </td>
                    <td class="px-3 py-1.5 text-sm text-slate-600 font-medium">
                      {{ money.format(subtotalDetalleEntrada(detalle)) }}
                    </td>
                    <td class="px-3 py-1.5 text-right">
                      <button
                        type="button"
                        class="rounded-xl border border-red-200 px-2 py-0.5 text-xs font-medium text-red-700 transition hover:bg-red-50"
                        @click="eliminarDetalleEntrada(detalle.id)"
                      >
                        Quitar
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="mt-3 flex justify-end">
            <div class="text-right">
              <p class="text-lg font-bold text-green-700">
                Total: {{ money.format(subtotalEntradas) }}
              </p>
            </div>
          </div>

          <div
            v-if="formMessage"
            class="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800"
          >
            {{ formMessage }}
          </div>

          <div class="mt-3 flex justify-end gap-2">
            <button
              type="button"
              class="btn-secondary"
              @click="closeNewEntrada"
            >
              Cancelar
            </button>
            <button
              type="button"
              class="btn-primary"
              @click="submitEntrada"
            >
              Registrar entrada
            </button>
          </div>
        </div>
      </div>
    </teleport>

    <!-- Modal de detalle -->
    <teleport to="body">
      <div
        v-if="showDetailModal"
        class="fixed inset-0 z-50 flex items-center justify-center"
      >
        <div class="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" @click="closeDetailModal"></div>

        <div
          class="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-4 sm:p-6 shadow-2xl"
        >
          <div class="flex items-center justify-between">
            <h3 class="text-2xl font-extrabold tracking-tight tabular-nums text-slate-900">
              Entrada #{{ selectedEntrada?.numero.toString() }}
            </h3>
            <button type="button" class="btn-close" @click="closeDetailModal">
              ✕
            </button>
          </div>

          <div v-if="selectedEntrada" class="mt-4 space-y-3">
            <div class="grid gap-4 md:grid-cols-2">
              <div>
                <p class="text-sm font-medium text-slate-500">Proveedor</p>
                <p class="text-slate-800">
                  {{ selectedEntrada.proveedor?.nombre || "—" }}
                </p>
              </div>
              <div>
                <p class="text-sm font-medium text-slate-500">Usuario</p>
                <p class="text-slate-800">{{ selectedEntrada.usuario?.nombre || "—" }}</p>
              </div>
              <div>
                <p class="text-sm font-medium text-slate-500">Dispositivo</p>
                <p class="text-slate-800">
                  {{ selectedEntrada.dispositivo?.nombre || "—" }}
                </p>
              </div>
              <div>
                <p class="text-sm font-medium text-slate-500">Estado</p>
                <span
                  :class="[
                    'inline-flex rounded-full px-2 py-1 text-xs font-medium',
                    selectedEntrada.estado === 'COMPLETADA'
                      ? 'bg-green-100 text-green-700'
                      : 'bg-red-100 text-red-700',
                  ]"
                >
                  {{ selectedEntrada.estado }}
                </span>
              </div>
              <div>
                <p class="text-sm font-medium text-slate-500">Fecha</p>
                <p class="text-slate-800">
                  {{ new Date(selectedEntrada.createdAt).toLocaleString("es-CU") }}
                </p>
              </div>
            </div>

            <div v-if="selectedEntrada.observaciones" class="rounded-xl bg-slate-50 p-3">
              <p class="text-sm font-medium text-slate-500">Observaciones</p>
              <p class="text-slate-800">{{ selectedEntrada.observaciones }}</p>
            </div>

            <div class="rounded-2xl border border-slate-200/80 overflow-x-auto">
              <table class="min-w-full divide-y divide-slate-200">
                <thead class="bg-slate-50/80">
                  <tr class="text-left text-xs font-bold uppercase tracking-[0.08em] text-slate-500">
                    <th class="px-4 py-3">Producto</th>
                    <th class="px-4 py-3">Cantidad</th>
                    <th class="px-4 py-3">Costo unitario</th>
                    <th class="px-4 py-3">Subtotal</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 bg-white">
                  <tr v-for="detalle in selectedEntrada.detalles" :key="detalle.id">
                    <td class="px-4 py-3 text-sm text-slate-800">
                      {{ detalle.producto.nombre }}
                      <span class="text-slate-500">({{ detalle.producto.codigo }})</span>
                    </td>
                    <td class="px-4 py-3 text-sm text-slate-600">
                      {{
                        formatearCantidad(
                          detalle.cantidad,
                          detalle.producto.unidadMedida,
                        )
                      }}
                    </td>
                    <td class="px-4 py-3 text-sm text-slate-600">
                      {{ money.format(Number(detalle.costoUnitario)) }}
                    </td>
                    <td class="px-4 py-3 text-sm text-slate-600 font-medium">
                      {{ money.format(Number(detalle.subtotal)) }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div class="flex justify-end gap-2 rounded-xl bg-slate-50 p-4">
              <div class="text-right">
                <p class="text-sm text-slate-500">Subtotal</p>
                <p class="text-lg font-semibold text-slate-800">
                  {{ money.format(Number(selectedEntrada.subtotal)) }}
                </p>
              </div>
              <div class="text-right">
                <p class="text-sm font-medium text-slate-500">Total</p>
                <p class="text-2xl font-extrabold tracking-tight tabular-nums text-green-700">
                  {{ money.format(Number(selectedEntrada.total)) }}
                </p>
              </div>
            </div>

            <div
              v-if="selectedEntrada.estado === 'COMPLETADA'"
              class="flex justify-end pt-4"
            >
              <button
                type="button"
                class="rounded-xl border border-red-200 px-4 py-2 text-sm font-medium text-red-700 transition hover:bg-red-50"
                @click="anularEntrada(selectedEntrada)"
              >
                Anular entrada
              </button>
            </div>
          </div>
        </div>
      </div>
    </teleport>

    <!-- Paginación -->
    <div
      v-if="totalRegistros > 0"
      class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-4 border-t border-slate-200"
    >
      <div class="text-sm text-slate-600">
        Mostrando
        <span class="font-semibold text-slate-900">
          {{ (paginaActual - 1) * limitePagina + 1 }}
        </span>
        a
        <span class="font-semibold text-slate-900">
          {{ Math.min(paginaActual * limitePagina, totalRegistros) }}
        </span>
        de
        <span class="font-semibold text-slate-900">{{ totalRegistros }}</span>
        registros
      </div>

      <div class="flex items-center gap-1">
        <button
          :disabled="paginaActual === 1"
          @click="paginaActual--"
          class="px-3 py-1.5 rounded-xl border border-slate-300 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Anterior
        </button>

        <button
          v-for="p in totalPagesArray"
          :key="p"
          @click="paginaActual = p"
          :class="[
            'px-3 py-1.5 rounded-xl text-sm font-medium transition',
            paginaActual === p
              ? 'bg-green-600 text-white'
              : 'border border-slate-300 text-slate-600 hover:bg-slate-50',
          ]"
        >
          {{ p }}
        </button>

        <button
          :disabled="paginaActual === totalPaginas"
          @click="paginaActual++"
          class="px-3 py-1.5 rounded-xl border border-slate-300 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Siguiente
        </button>
      </div>
    </div>
  </section>
</template>
