<script setup lang="ts">
definePageMeta({
  middleware: "auth",
});

import type {
  Movimiento,
  PaginatedResponse,
} from "~/types/producto";
import { formatearCantidad } from "~/utils/stock";

const authStore = useAuthStore();
const { $api } = useNuxtApp();
const route = useRoute();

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


let temporizadorBusqueda: ReturnType<typeof setTimeout> | null = null;

const movimientos = ref<Movimiento[]>([]);
const movimientosPending = ref(true);
const showDetailModal = ref(false);
const selectedMovimiento = ref<Movimiento | null>(null);

const filtroTipo = ref<
  | "TODOS"
  | "ENTRADA"
  | "SALIDA"
  | "AJUSTE_POSITIVO"
  | "AJUSTE_NEGATIVO"
>("TODOS");

const loadMovimientos = async () => {
  movimientosPending.value = true;
  try {
    const params: Record<string, string | number> = {
      page: paginaActual.value,
      limit: limitePagina.value,
    };

    if (busqueda.value) {
      params.q = busqueda.value;
    }

    if (filtroTipo.value !== "TODOS") {
      params.tipo = filtroTipo.value;
    }

    const response = await $api<PaginatedResponse<Movimiento>>(
      "/movimientos",
      {
        query: params,
      },
    );

    movimientos.value = response.data ?? [];
    totalRegistros.value = response.total;
    totalPaginas.value = response.totalPages;
  } catch (error: any) {
    console.error("Error al cargar movimientos:", error);
    movimientos.value = [];
  } finally {
    movimientosPending.value = false;
  }
};

// Recarga al cambiar página o límite.
watch([paginaActual, limitePagina], () => {
  loadMovimientos();
});

// Al cambiar el filtro de tipo se vuelve a la página 1 y se recarga.
watch(filtroTipo, () => {
  if (paginaActual.value !== 1) {
    paginaActual.value = 1;
  } else {
    loadMovimientos();
  }
});

// Debounce para la búsqueda: reinicia a la página 1 y recarga.
watch(busqueda, () => {
  if (temporizadorBusqueda) clearTimeout(temporizadorBusqueda);
  temporizadorBusqueda = setTimeout(() => {
    if (paginaActual.value !== 1) {
      paginaActual.value = 1;
    } else {
      loadMovimientos();
    }
  }, 300);
});

onMounted(() => {
  loadMovimientos();
});

const totalPagesArray = computed(() => {
  const paginas: number[] = [];
  for (let i = 1; i <= totalPaginas.value; i++) {
    paginas.push(i);
  }
  return paginas;
});

const verDetalle = (movimiento: Movimiento) => {
  selectedMovimiento.value = movimiento;
  showDetailModal.value = true;
};

const closeDetailModal = () => {
  showDetailModal.value = false;
  selectedMovimiento.value = null;
};

const tipoLabels: Record<string, string> = {
  INVENTARIO_INICIAL: "Inventario inicial",
  ENTRADA: "ENTRADA",
  VENTA: "VENTA",
  SALIDA: "SALIDA",
  AJUSTE_POSITIVO: "AJST POSITIVO",
  AJUSTE_NEGATIVO: "AJST NEGATIVO",
};

const tipoBadgeClass: Record<string, string> = {
  INVENTARIO_INICIAL: "bg-gray-100 text-gray-700",
  ENTRADA: "bg-green-100 text-green-700 w-28 justify-center",
  VENTA: "bg-blue-100 text-blue-700 w-28 justify-center",
  SALIDA: "bg-red-100 text-orange-700 w-28 justify-center",
  AJUSTE_POSITIVO: "bg-emerald-100 text-emerald-700 w-28 justify-center",
  AJUSTE_NEGATIVO: "bg-yellow-100 text-orange-700 w-28 justify-center",
};

const totalMovimientos = computed(() => totalRegistros.value);
const movimientosEntrada = computed(
  () => movimientos.value.filter((m) => m.tipo === "ENTRADA").length,
);
const movimientosSalida = computed(
  () => movimientos.value.filter((m) => m.tipo === "SALIDA").length,
);
const movimientosAjuste = computed(
  () =>
    movimientos.value.filter(
      (m) => m.tipo === "AJUSTE_POSITIVO" || m.tipo === "AJUSTE_NEGATIVO",
    ).length,
);
</script>

<template>
  <section class="space-y-4">
    <div class="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
      <div
        class="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-3 py-2 shadow-card ring-1 ring-slate-900/5"
      >
        <p class="text-[12px] font-bold uppercase tracking-[0.1em] text-slate-500">Total movimientos:</p>
        <p class="text-2xl font-extrabold tracking-tight tabular-nums text-slate-800">{{ totalMovimientos }}</p>
      </div>

      <div
        class="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-3 py-2 shadow-card ring-1 ring-slate-900/5"
      >
        <p class="text-[12px] font-bold uppercase tracking-[0.1em] text-slate-500">Entradas:</p>
        <p class="text-2xl font-extrabold tracking-tight tabular-nums text-green-600">{{ movimientosEntrada }}</p>
      </div>

      <div
        class="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-3 py-2 shadow-card ring-1 ring-slate-900/5"
      >
        <p class="text-[12px] font-bold uppercase tracking-[0.1em] text-slate-500">Salidas:</p>
        <p class="text-2xl font-extrabold tracking-tight tabular-nums text-orange-600">{{ movimientosSalida }}</p>
      </div>

      <div
        class="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-3 py-2 shadow-card ring-1 ring-slate-900/5"
      >
        <p class="text-[12px] font-bold uppercase tracking-[0.1em] text-slate-500">Ajustes:</p>
        <p class="text-2xl font-extrabold tracking-tight tabular-nums text-yellow-500">{{ movimientosAjuste }}</p>
      </div>
    </div>

    <div class="space-y-4">
      <div class="rounded-2xl bg-white px-4 py-3  shadow-card ring-1 ring-slate-900/5">
        <div class="space-y-2 sm:flex-row sm:items-end sm:justify-between">
          <div class="flex gap-5 aling-center">
            <h2 class="text-lg font-bold tracking-tight text-slate-900">
              Listado de movimientos
            </h2>
            <p class="mt-1 text-sm text-slate-500">
              Consulta el historial completo de movimientos de inventario.
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-3">
            <div class="w-full sm:w-auto">
              <input
                v-model="busqueda"
                type="text"
                placeholder="Buscar producto, usuario o referencia..."
                class="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-base outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100 sm:text-sm"
              />
            </div>

            <div class="flex rounded-xl border border-slate-200 overflow-hidden">
              <button
                v-for="tipo in [
                  'TODOS',
                  'ENTRADA',
                  'SALIDA',
                  'AJUSTE_POSITIVO',
                  'AJUSTE_NEGATIVO',
                ]"
                :key="tipo"
                type="button"
                :class="[
                  'px-3 py-1.5 text-sm font-medium transition',
                  filtroTipo === tipo
                    ? 'bg-green-600 text-white'
                    : 'bg-white text-slate-600 hover:bg-slate-50',
                ]"
                @click="filtroTipo = tipo"
              >
                {{ tipo === "TODOS" ? "Todos" : tipoLabels[tipo] || tipo }}
              </button>
            </div>
            <div class="text-sm text-slate-700 align-top">
              {{
                movimientosPending
                  ? "Cargando movimientos..."
                  : `${movimientos.length} registros`
              }}
            </div>
          </div>
        </div>

        <div
          v-if="productoEnlazado"
          class="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm text-blue-800"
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

        <div class="mt-6 overflow-x-auto rounded-xl border border-slate-200">
          <table class="min-w-full divide-y divide-slate-200">
            <thead class="bg-slate-50/80">
              <tr
                class="text-left text-xs font-bold uppercase tracking-[0.08em] text-slate-500"
              >
                <th class="px-4 py-3">Fecha</th>
                <th class="px-4 py-3">Tipo</th>
                <th class="px-4 py-3">Producto</th>
                <th class="px-4 py-3">Cantidad</th>
                <th class="px-4 py-3">Stock anterior</th>
                <th class="px-4 py-3">Stock posterior</th>
                <th class="px-4 py-3">Usuario</th>
                <th class="px-4 py-3">Acciones</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr
                v-if="!movimientosPending && movimientos.length === 0"
              >
                <td
                  colspan="8"
                  class="px-4 py-10 text-center text-sm text-slate-500"
                >
                  No hay movimientos registrados todavía.
                </td>
              </tr>

              <tr
                v-for="movimiento in movimientos"
                :key="movimiento.id"
                class="align-center"
              >
                <td class="px-4 py-3 text-sm text-slate-600">
                  {{
                    new Date(movimiento.createdAt).toLocaleDateString("es-CU")
                  }}
                </td>

                <td class="px-4 py-2 text-sm text-slate-600 font-medium">
                  <span
                    :class="[
                      'inline-flex rounded-full px-2 py-1 text-xs font-medium',
                      tipoBadgeClass[movimiento.tipo] ||
                        'bg-gray-100 text-gray-700',
                    ]"
                  >
                    {{ tipoLabels[movimiento.tipo] || movimiento.tipo }}
                  </span>
                  <span
                    v-if="movimiento.motivo"
                    class="mt-1 block max-w-44 text-[11px] font-normal leading-tight text-slate-500"
                  >
                    {{ movimiento.motivo }}
                  </span>
                </td>

                <td class="px-4 py-3 text-sm text-slate-600">
                  {{ movimiento.producto.nombre }}
                  <span class="text-slate-500"
                    >({{ movimiento.producto.codigo }})</span
                  >
                </td>

                <td class="px-4 py-3 text-sm text-slate-600">
                  {{
                    formatearCantidad(
                      movimiento.cantidad,
                      movimiento.producto.unidadMedida,
                    )
                  }}
                </td>

                <td class="px-4 py-3 text-sm text-slate-600">
                  {{
                    formatearCantidad(
                      movimiento.stockAnterior,
                      movimiento.producto.unidadMedida,
                    )
                  }}
                </td>

                <td class="px-4 py-3 text-sm text-slate-600">
                  {{
                    formatearCantidad(
                      movimiento.stockPosterior,
                      movimiento.producto.unidadMedida,
                    )
                  }}
                </td>

                <td class="px-4 py-3 text-sm text-slate-600">
                  {{ movimiento.usuario.nombre }}
                </td>

                <td class="px-4 py-3">
                  <div class="flex flex-wrap gap-2">
                    <button
                      type="button"
                      class="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                      @click="verDetalle(movimiento)"
                    >
                      Detalles
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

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

    <!-- Modal de detalle -->
    <teleport to="body">
      <div
        v-if="showDetailModal"
        class="fixed inset-0 z-50 flex items-center justify-center"
      >
        <div
          class="absolute inset-0 bg-slate-950/50 backdrop-blur-sm"
          @click="closeDetailModal"
        ></div>

        <div
          class="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-4 sm:p-6 shadow-2xl"
        >
          <div class="flex items-center justify-between">
            <h3 class="text-2xl font-extrabold tracking-tight tabular-nums text-slate-900">
              Movimiento #{{ selectedMovimiento?.id.slice(0, 8) }}
            </h3>
            <button
              type="button"
              class="btn-close"
              @click="closeDetailModal"
            >
              ✕
            </button>
          </div>

          <div v-if="selectedMovimiento" class="mt-4 space-y-3">
            <div class="grid gap-4 md:grid-cols-2">
              <div>
                <p class="text-sm font-medium text-slate-500">Tipo</p>
                <p class="text-slate-800">
                  {{
                    tipoLabels[selectedMovimiento.tipo] ||
                    selectedMovimiento.tipo
                  }}
                </p>
              </div>
              <div>
                <p class="text-sm font-medium text-slate-500">Producto</p>
                <p class="text-slate-800">
                  {{ selectedMovimiento.producto.nombre }}
                  <span class="text-slate-500"
                    >({{ selectedMovimiento.producto.codigo }})</span
                  >
                </p>
              </div>
              <div>
                <p class="text-sm font-medium text-slate-500">Cantidad</p>
                <p class="text-slate-800">
                  {{
                    formatearCantidad(
                      selectedMovimiento.cantidad,
                      selectedMovimiento.producto.unidadMedida,
                    )
                  }}
                </p>
              </div>
              <div>
                <p class="text-sm font-medium text-slate-500">Stock anterior</p>
                <p class="text-slate-800">
                  {{
                    formatearCantidad(
                      selectedMovimiento.stockAnterior,
                      selectedMovimiento.producto.unidadMedida,
                    )
                  }}
                </p>
              </div>
              <div>
                <p class="text-sm font-medium text-slate-500">
                  Stock posterior
                </p>
                <p class="text-slate-800">
                  {{
                    formatearCantidad(
                      selectedMovimiento.stockPosterior,
                      selectedMovimiento.producto.unidadMedida,
                    )
                  }}
                </p>
              </div>
              <div>
                <p class="text-sm font-medium text-slate-500">Referencia</p>
                <p class="text-slate-800">
                  {{ selectedMovimiento.referenciaTipo }} #
                  {{ selectedMovimiento.referenciaId.slice(0, 8) }}
                </p>
              </div>
              <div>
                <p class="text-sm font-medium text-slate-500">Usuario</p>
                <p class="text-slate-800">
                  {{ selectedMovimiento.usuario.nombre }}
                </p>
              </div>
              <div>
                <p class="text-sm font-medium text-slate-500">Dispositivo</p>
                <p class="text-slate-800">
                  {{ selectedMovimiento.dispositivo.nombre }}
                </p>
              </div>
              <div class="md:col-span-2">
                <p class="text-sm font-medium text-slate-500">Fecha</p>
                <p class="text-slate-800">
                  {{
                    new Date(selectedMovimiento.createdAt).toLocaleString(
                      "es-CU",
                    )
                  }}
                </p>
              </div>
            </div>

            <div
              v-if="selectedMovimiento.motivo"
              class="rounded-xl bg-slate-50 p-3"
            >
              <p class="text-sm font-medium text-slate-500">Motivo</p>
              <p class="text-slate-800">{{ selectedMovimiento.motivo }}</p>
            </div>
          </div>
        </div>
      </div>
    </teleport>
  </section>
</template>
