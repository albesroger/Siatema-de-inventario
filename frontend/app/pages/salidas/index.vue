<script setup lang="ts">
definePageMeta({
  middleware: "auth",
});

import type {
  ApiResponse,
  PaginatedResponse,
  Producto,
  Salida,
} from "~/types/producto";
import { useConfirm } from "~/composables/useConfirm";
import { formatearCantidad } from "~/utils/stock";

const authStore = useAuthStore();
const { $api } = useNuxtApp();
const { confirm: confirmar } = useConfirm();

const salidas = ref<Salida[]>([]);
const salidasPending = ref(true);
const showDetailModal = ref(false);
const selectedSalida = ref<Salida | null>(null);

const filtroEstado = ref<"TODAS" | "COMPLETADA" | "ANULADA">("TODAS");

// ========================================================
// BÚSQUEDA Y PAGINACIÓN
// ========================================================

const busqueda = ref("");
const paginaActual = ref(1);
const limitePagina = ref(20);
const totalPaginas = ref(0);
const totalRegistros = ref(0);

let temporizadorBusqueda: ReturnType<typeof setTimeout> | null = null;

const loadSalidas = async () => {
  salidasPending.value = true;
  try {
    const params: Record<string, string | number> = {
      page: paginaActual.value,
      limit: limitePagina.value,
    };

    if (busqueda.value) {
      params.q = busqueda.value;
    }

    if (filtroEstado.value !== "TODAS") {
      params.estado = filtroEstado.value;
    }

    const response = await $api<PaginatedResponse<Salida>>("/salidas", {
      query: params,
    });

    salidas.value = response.data ?? [];
    totalRegistros.value = response.total;
    totalPaginas.value = response.totalPages;
  } catch (error: any) {
    console.error("Error al cargar salidas:", error);
    salidas.value = [];
  } finally {
    salidasPending.value = false;
  }
};

onMounted(() => {
  loadSalidas();
});

// Recarga al cambiar página o límite.
watch([paginaActual, limitePagina], () => {
  loadSalidas();
});

// Al cambiar el filtro de estado se vuelve a la página 1 y se recarga.
watch(filtroEstado, () => {
  if (paginaActual.value !== 1) {
    paginaActual.value = 1; // el watch de paginación recarga
  } else {
    loadSalidas();
  }
});

// Debounce para la búsqueda: reinicia a la página 1 y recarga.
watch(busqueda, () => {
  if (temporizadorBusqueda) clearTimeout(temporizadorBusqueda);
  temporizadorBusqueda = setTimeout(() => {
    if (paginaActual.value !== 1) {
      paginaActual.value = 1; // el watch de paginación recarga
    } else {
      loadSalidas();
    }
  }, 300);
});

const salidasVistas = computed(() => {
  const lista = salidas.value ?? [];
  if (filtroEstado.value === "TODAS") return lista;
  return lista.filter((s) => s.estado === filtroEstado.value);
});

const totalPagesArray = computed(() => {
  const paginas: number[] = [];
  for (let i = 1; i <= totalPaginas.value; i++) {
    paginas.push(i);
  }
  return paginas;
});

const verDetalle = (salida: Salida) => {
  selectedSalida.value = salida;
  showDetailModal.value = true;
};

const closeDetailModal = () => {
  showDetailModal.value = false;
  selectedSalida.value = null;
};

const anularSalida = async (salida: Salida) => {
  const confirmed = await confirmar({
    title: "Anular salida",
    message: `¿Anular la salida #${salida.numero.toString()}? Esta acción revertirá el stock de los productos.`,
    confirmText: "Anular salida",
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
      alert("No hay un dispositivo activo disponible para anular la salida.");
      return;
    }

    await $api(`/salidas/${salida.id}/anular`, {
      method: "POST",
      body: {
        dispositivoId: dispositivo.id,
      },
    });

    await loadSalidas();
    closeDetailModal();
  } catch (error: any) {
    alert(error?.data?.message || "No se pudo anular la salida");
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

const totalSalidas = computed(() => totalRegistros.value);
const salidasCompletadas = computed(
  () => (salidas.value ?? []).filter((s) => s.estado === "COMPLETADA").length,
);
const salidasAnuladas = computed(
  () => (salidas.value ?? []).filter((s) => s.estado === "ANULADA").length,
);

// ========================================================
// NUEVA SALIDA
// ========================================================

const showNewSalidaModal = ref(false);
const dispositivosDisponibles = ref<{ id: string; nombre: string }[]>([]);
const productosDisponibles = ref<Producto[]>([]);
const selectedDispositivoId = ref("");
const motivoSalida = ref("");
const productoSeleccionadoId = ref("");
const cantidadSalida = ref(1);
const detallesSalida = ref<
  {
    id: string;
    productoId: string;
    cantidad: number;
  }[]
>([]);
const formMessage = ref("");

const loadDispositivosSalida = async () => {
  const response =
    await $api<ApiResponse<{ id: string; nombre: string; estado: string }[]>>(
      "/dispositivos",
    );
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

const loadProductosSalida = async () => {
  // Cargar todos los productos activos con stock recorriendo las páginas.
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

  productosDisponibles.value = productos.filter(
    (p) => p.estado === "ACTIVO" && Number(p.stockActual) > 0,
  );
};

// Escáner de código de barras (USB tipo teclado)
const scanSalidaRef = ref<HTMLInputElement | null>(null);

watch(scanSalidaRef, (el) => {
  if (el) el.focus();
});

const scanSalidaInput = ref("");
const scanSalidaMsg = ref("");

const openNewSalida = async () => {
  formMessage.value = "";
  detallesSalida.value = [];
  motivoSalida.value = "";
  selectedDispositivoId.value = "";
  scanSalidaInput.value = "";
  scanSalidaMsg.value = "";
  showNewSalidaModal.value = true;

  try {
    await Promise.all([loadDispositivosSalida(), loadProductosSalida()]);
  } catch (error: any) {
    formMessage.value =
      error?.data?.message ||
      error?.message ||
      "No se pudieron cargar los datos para la salida.";
  }

  nextTick(() => scanSalidaRef.value?.focus());
};

const closeNewSalida = () => {
  showNewSalidaModal.value = false;
  formMessage.value = "";
};

const agregarProductoSalida = () => {
  formMessage.value = "";

  if (!productoSeleccionadoId.value) {
    formMessage.value = "Selecciona un producto.";
    return;
  }

  const producto = productosDisponibles.value.find(
    (p) => p.id === productoSeleccionadoId.value,
  );

  if (!producto) {
    formMessage.value = "Producto no encontrado.";
    return;
  }

  const cantidad = Number(cantidadSalida.value);

  if (cantidad <= 0) {
    formMessage.value = "La cantidad debe ser mayor a 0.";
    return;
  }

  if (cantidad > Number(producto.stockActual)) {
    formMessage.value = `Stock insuficiente. Disponible: ${formatearCantidad(
      producto.stockActual,
      producto.unidadMedida,
    )}`;
    return;
  }

  const existente = detallesSalida.value.find(
    (d) => d.productoId === producto.id,
  );

  if (existente) {
    if (existente.cantidad + cantidad > Number(producto.stockActual)) {
      formMessage.value = `Stock insuficiente. Disponible: ${formatearCantidad(
        producto.stockActual,
        producto.unidadMedida,
      )}`;
      return;
    }
    existente.cantidad += cantidad;
  } else {
    detallesSalida.value.push({
      id: crypto.randomUUID(),
      productoId: producto.id,
      cantidad,
    });
  }

  productoSeleccionadoId.value = "";
  cantidadSalida.value = 1;
};

const procesarScanSalida = () => {
  const codigo = scanSalidaInput.value.trim();
  scanSalidaMsg.value = "";
  if (!codigo) return;

  const producto = productosDisponibles.value.find(
    (p) =>
      (p.codigoBarras && p.codigoBarras === codigo) ||
      p.codigo === codigo,
  );

  if (!producto) {
    scanSalidaMsg.value = `No se encontró ningún producto disponible con el código: ${codigo}`;
    scanSalidaInput.value = "";
    return;
  }

  productoSeleccionadoId.value = producto.id;
  cantidadSalida.value = 1;
  agregarProductoSalida();
  scanSalidaInput.value = "";
  nextTick(() => scanSalidaRef.value?.focus());
};

const eliminarDetalleSalida = (id: string) => {
  detallesSalida.value = detallesSalida.value.filter((d) => d.id !== id);
};

const nombreProducto = (productoId: string) =>
  productosDisponibles.value.find((p) => p.id === productoId)?.nombre || "—";

const unidadProducto = (productoId: string) =>
  productosDisponibles.value.find((p) => p.id === productoId)?.unidadMedida;

const submitSalida = async () => {
  formMessage.value = "";

  if (detallesSalida.value.length === 0) {
    formMessage.value = "Agrega al menos un producto a la salida.";
    return;
  }

  if (!selectedDispositivoId.value) {
    formMessage.value = "Selecciona un dispositivo.";
    return;
  }

  if (!motivoSalida.value) {
    formMessage.value = "Selecciona un motivo.";
    return;
  }

  const payload = {
    dispositivoId: selectedDispositivoId.value,
    motivo: motivoSalida.value,
    detalles: detallesSalida.value.map((d) => ({
      productoId: d.productoId,
      cantidad: Number(d.cantidad),
    })),
  };

  try {
    await $api("/salidas", {
      method: "POST",
      body: payload,
    });

    await loadSalidas();
    closeNewSalida();
  } catch (error: any) {
    formMessage.value =
      error?.data?.message ||
      error?.message ||
      "No se pudo registrar la salida";
  }
};
</script>

<template>
  <section class="space-y-3">
    <div
      class="rounded-lg bg-gradient-to-r from-green-900 to-green-700 p-2 pl-3 text-white shadow-lg flex items-center"
    >
      <p
        class="text-sm uppercase tracking-[0.3em] text-white font-medium"
      >
        Salidas
      </p>
    </div>

    <div class="grid gap-3 sm:gap-2 md:grid-cols-3">
      <div
        class="flex gap-2 items-center rounded-lg bg-white px-3 py-2 border border-green-400 shadow-sm ring-1 ring-slate-200"
      >
        <p class="text-lg text-slate-700 font-medium">Total salidas:</p>
        <p class="text-xl font-bold text-slate-800">{{ totalSalidas }}</p>
      </div>

      <div
        class="flex gap-2 items-center rounded-lg bg-white px-3 py-2 border border-green-400 shadow-sm ring-1 ring-slate-200"
      >
        <p class="text-lg text-slate-700 font-medium">Completadas:</p>
        <p class="text-xl font-bold text-green-600">{{ salidasCompletadas }}</p>
      </div>

      <div
        class="flex gap-2 items-center rounded-lg bg-white px-3 py-2 border border-green-400 shadow-sm ring-1 ring-slate-200"
      >
        <p class="text-lg text-slate-700 font-medium">Anuladas:</p>
        <p class="text-xl font-bold text-red-600">{{ salidasAnuladas }}</p>
      </div>
    </div>

    <div class="space-y-3">
      <div
        class="rounded-lg bg-white p-2 pl-3 shadow-sm ring-1 ring-slate-200 flex items-start gap-4"
      >
        <button
          class="rounded-lg bg-green-600 px-4 py-2 text-white font-medium hover:bg-green-700"
          @click="openNewSalida"
        >
          Nueva salida
        </button>
        <div class="flex-1 max-w-sm">
          <input
            v-model="busqueda"
            type="text"
            placeholder="Buscar usuario, motivo o producto..."
            class="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-base outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 sm:text-sm"
          />
        </div>
      </div>

      <div
        class="rounded-lg bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-5"
      >
        <div
          class="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between"
        >
          <div>
            <h2 class="text-lg font-semibold text-green-800">
              Listado de salidas
            </h2>
            <p class="mt-1 text-sm text-slate-500">
              Consulta el historial de salidas de inventario.
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-3">
            <div
              class="flex rounded-lg border border-slate-200 overflow-hidden"
            >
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
              salidasPending
                ? "Cargando salidas..."
                : `${totalRegistros} registros`
            }}
          </div>
        </div>

        <div class="mt-6 overflow-x-auto rounded-lg border border-slate-200">
          <table class="min-w-full divide-y divide-slate-200">
            <thead class="bg-slate-50">
              <tr
                class="text-left text-sm font-semibold uppercase tracking-wide text-green-800"
              >
                <th class="px-4 py-3">#</th>
                <th class="px-4 py-3">Motivo</th>
                <th class="px-4 py-3">Productos</th>
                <th class="px-4 py-3">Usuario</th>
                <th class="px-4 py-3">Estado</th>
                <th class="px-4 py-3">Fecha</th>
                <th class="px-4 py-3 flex justify-center">Acciones</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr v-if="!salidasPending && salidasVistas.length === 0">
                <td
                  colspan="7"
                  class="px-4 py-10 text-center text-sm text-slate-500"
                >
                  No hay salidas registradas todavía.
                </td>
              </tr>

              <tr
                v-for="salida in salidasVistas"
                :key="salida.id"
                class="align-center"
              >
                <td class="px-4 py-2">
                  <p class="font-medium text-slate-800 text-sm">
                    {{ salida.numero.toString() }}
                  </p>
                </td>

                <td class="px-4 py-2 text-sm text-slate-600">
                  {{ motivoLabels[salida.motivo] || salida.motivo }}
                </td>

                <td class="px-4 py-2 text-sm text-slate-600">
                  {{ salida.detalles?.length ?? 0 }} items
                </td>

                <td class="px-4 py-2 text-sm text-slate-600">
                  {{ salida.usuario?.nombre || "—" }}
                </td>

                <td class="px-4 py-2 text-sm text-slate-600 font-medium">
                  <span
                    :class="[
                      'inline-flex rounded-full px-2 py-1 text-xs font-medium',
                      salida.estado === 'COMPLETADA'
                        ? 'bg-green-100 text-green-700 justify-center'
                        : 'bg-red-100 text-red-700 justify-center w-24',
                    ]"
                  >
                    {{ salida.estado }}
                  </span>
                </td>

                <td class="px-4 py-2 text-sm text-slate-600">
                  {{ new Date(salida.createdAt).toLocaleDateString("es-CU") }}
                </td>

                <td class="px-4 py-2">
                  <div class="flex flex-wrap gap-2">
                    <button
                      type="button"
                      class="rounded-lg border border-blue-200 px-3 py-1 text-sm font-medium text-blue-700 transition hover:bg-blue-50"
                      @click="verDetalle(salida)"
                    >
                      Detalles
                    </button>

                    <button
                      v-if="salida.estado === 'COMPLETADA'"
                      type="button"
                      class="rounded-lg border border-red-200 px-3 py-1 text-sm font-medium text-red-700 transition hover:bg-red-50"
                      @click="anularSalida(salida)"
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
    </div>

    <!-- Modal: Nueva salida -->
    <teleport to="body">
      <div
        v-if="showNewSalidaModal"
        class="fixed inset-0 z-50 flex items-center justify-center"
      >
        <div class="absolute inset-0 bg-black/50" @click="closeNewSalida"></div>

        <div
          class="relative w-full max-w-4xl max-h-[95vh] overflow-y-auto rounded-xl bg-white p-2.5 sm:p-5 shadow-lg"
        >
          <div class="flex items-center justify-between">
            <h3 class="text-lg font-semibold text-green-700">Nueva salida</h3>
            <button
              type="button"
              class="text-slate-500"
              @click="closeNewSalida"
            >
              ✕
            </button>
          </div>

          <div class="mt-3 grid gap-2 md:grid-cols-2">
            <div>
              <label class="mb-1 block text-sm font-medium text-slate-700"
                >Dispositivo *</label
              >
              <select
                v-model="selectedDispositivoId"
                class="w-full rounded-xl border border-slate-300 px-2 py-1.5 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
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
                >Motivo *</label
              >
              <select
                v-model="motivoSalida"
                class="w-full rounded-xl border border-slate-300 px-2 py-1.5 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              >
                <option value="">Selecciona un motivo</option>
                <option
                  v-for="(label, value) in motivoLabels"
                  :key="value"
                  :value="value"
                >
                  {{ label }}
                </option>
              </select>
            </div>
          </div>

          <div class="mt-3 rounded-lg border border-slate-200 p-2.5">
            <p class="text-sm font-semibold text-slate-700 mb-2">
              Agregar productos
            </p>

            <div class="mb-2 grid gap-2 grid-cols-1 md:grid-cols-2 items-start">
              <div class="rounded-lg border border-blue-200 bg-blue-50 p-2.5">
                <label class="mb-1 block text-xs font-medium text-slate-600"
                  >Escáner de código de barras</label
                >
                <input
                  ref="scanSalidaRef"
                  v-model="scanSalidaInput"
                  type="text"
                  :autofocus="true"
                  class="w-full rounded-xl border border-blue-300 px-3 py-1.5 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                  placeholder="Escanea un código de barras y presiona Enter..."
                  @keydown.enter="procesarScanSalida"
                />
                <p v-if="scanSalidaMsg" class="mt-0.5 text-xs text-red-600">
                  {{ scanSalidaMsg }}
                </p>
                <p v-else class="mt-0.5 text-xs text-slate-500">
                  Escanea el código del producto para agregarlo automáticamente al detalle.
                </p>
              </div>

              <div class="space-y-2">
                <div>
                  <select
                    v-model="productoSeleccionadoId"
                    class="w-full rounded-xl border border-slate-300 px-2 py-1.5 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  >
                    <option value="">Selecciona un producto</option>
                    <option
                      v-for="producto in productosDisponibles"
                      :key="producto.id"
                      :value="producto.id"
                    >
                      {{ producto.nombre }}
                      (Stock:
                      {{
                        formatearCantidad(
                          producto.stockActual,
                          producto.unidadMedida,
                        )
                      }})
                    </option>
                  </select>
                  <p class="mt-0.5 text-xs font-medium text-slate-500">Producto</p>
                </div>

                <div>
                  <input
                    v-model.number="cantidadSalida"
                    type="number"
                    min="1"
                    step="0.001"
                    placeholder="Cantidad"
                    class="w-full rounded-xl border border-slate-300 px-2 py-1.5 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                  <p class="mt-0.5 text-xs font-medium text-slate-500">Cantidad</p>
                </div>

                <button
                  type="button"
                  class="w-full rounded-lg bg-green-600 px-3 py-1.5 text-sm text-white font-medium hover:bg-green-700"
                  @click="agregarProductoSalida"
                >
                  Agregar
                </button>
              </div>
            </div>
          </div>

          <div class="mt-3">
            <p class="text-sm font-semibold text-slate-700 mb-2">Detalles</p>

            <div class="overflow-x-auto rounded-lg border border-slate-200">
              <table class="min-w-full divide-y divide-slate-200">
                <thead class="bg-slate-50">
                  <tr class="text-left text-sm font-semibold text-slate-700">
                    <th class="px-3 py-2">Producto</th>
                    <th class="px-3 py-2">Cantidad</th>
                    <th class="px-3 py-2"></th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 bg-white">
                  <tr v-if="detallesSalida.length === 0">
                    <td
                      colspan="3"
                      class="px-3 py-4 text-center text-sm text-slate-500"
                    >
                      No hay productos agregados todavía.
                    </td>
                  </tr>
                  <tr v-for="detalle in detallesSalida" :key="detalle.id">
                    <td class="px-3 py-1.5 text-sm text-slate-800">
                      {{ nombreProducto(detalle.productoId) }}
                    </td>
                    <td class="px-3 py-1.5 text-sm text-slate-600">
                      {{
                        formatearCantidad(
                          detalle.cantidad,
                          unidadProducto(detalle.productoId),
                        )
                      }}
                    </td>
                    <td class="px-3 py-1.5 text-right">
                      <button
                        type="button"
                        class="rounded-lg border border-red-200 px-2 py-0.5 text-xs font-medium text-red-700 transition hover:bg-red-50"
                        @click="eliminarDetalleSalida(detalle.id)"
                      >
                        Quitar
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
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
              class="rounded-xl border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-100"
              @click="closeNewSalida"
            >
              Cancelar
            </button>
            <button
              type="button"
              class="rounded-xl bg-green-600 hover:bg-green-700 px-3 py-1.5 text-sm font-semibold text-white"
              @click="submitSalida"
            >
              Registrar salida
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
        <div
          class="absolute inset-0 bg-black/50"
          @click="closeDetailModal"
        ></div>

        <div
          class="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-lg bg-white p-4 sm:p-6 shadow-lg"
        >
          <div class="flex items-center justify-between">
            <h3 class="text-xl font-semibold text-green-700">
              Salida #{{ selectedSalida?.numero.toString() }}
            </h3>
            <button
              type="button"
              class="text-slate-500"
              @click="closeDetailModal"
            >
              ✕
            </button>
          </div>

          <div v-if="selectedSalida" class="mt-4 space-y-3">
            <div class="grid gap-4 md:grid-cols-2">
              <div>
                <p class="text-sm font-medium text-slate-500">Motivo</p>
                <p class="text-slate-800">
                  {{
                    motivoLabels[selectedSalida.motivo] || selectedSalida.motivo
                  }}
                </p>
              </div>
              <div>
                <p class="text-sm font-medium text-slate-500">Usuario</p>
                <p class="text-slate-800">
                  {{ selectedSalida.usuario?.nombre || "—" }}
                </p>
              </div>
              <div>
                <p class="text-sm font-medium text-slate-500">Dispositivo</p>
                <p class="text-slate-800">
                  {{ selectedSalida.dispositivo?.nombre || "—" }}
                </p>
              </div>
              <div>
                <p class="text-sm font-medium text-slate-500">Estado</p>
                <span
                  :class="[
                    'inline-flex rounded-full px-2 py-1 text-xs font-medium',
                    selectedSalida.estado === 'COMPLETADA'
                      ? 'bg-green-100 text-green-700 '
                      : 'bg-red-100 text-red-700',
                  ]"
                >
                  {{ selectedSalida.estado }}
                </span>
              </div>
              <div class="md:col-span-2">
                <p class="text-sm font-medium text-slate-500">Fecha</p>
                <p class="text-slate-800">
                  {{
                    new Date(selectedSalida.createdAt).toLocaleString("es-CU")
                  }}
                </p>
              </div>
            </div>

            <div
              v-if="selectedSalida.observaciones"
              class="rounded-lg bg-slate-50 p-3"
            >
              <p class="text-sm font-medium text-slate-500">Observaciones</p>
              <p class="text-slate-800">{{ selectedSalida.observaciones }}</p>
            </div>

            <div class="rounded-lg border border-slate-200 overflow-x-auto">
              <table class="min-w-full divide-y divide-slate-200">
                <thead class="bg-slate-50">
                  <tr class="text-left text-sm font-semibold text-slate-700">
                    <th class="px-4 py-3">Producto</th>
                    <th class="px-4 py-3">Cantidad</th>
                    <th class="px-4 py-3">Observaciones</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 bg-white">
                  <tr
                    v-for="detalle in selectedSalida.detalles"
                    :key="detalle.id"
                  >
                    <td class="px-4 py-3 text-sm text-slate-800">
                      {{ detalle.producto.nombre }}
                      <span class="text-slate-500"
                        >({{ detalle.producto.codigo }})</span
                      >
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
                      {{ detalle.observaciones || "—" }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div
              v-if="selectedSalida.estado === 'COMPLETADA'"
              class="flex justify-end pt-4"
            >
              <button
                type="button"
                class="rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-700 transition hover:bg-red-50"
                @click="anularSalida(selectedSalida)"
              >
                Anular salida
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
          class="px-3 py-1.5 rounded-lg border border-slate-300 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Anterior
        </button>

        <button
          v-for="p in totalPagesArray"
          :key="p"
          @click="paginaActual = p"
          :class="[
            'px-3 py-1.5 rounded-lg text-sm font-medium transition',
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
          class="px-3 py-1.5 rounded-lg border border-slate-300 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Siguiente
        </button>
      </div>
    </div>
  </section>
</template>
