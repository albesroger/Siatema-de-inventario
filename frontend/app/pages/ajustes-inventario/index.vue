<script setup lang="ts">
definePageMeta({
  middleware: "auth",
});

import type { ApiResponse, Ajuste, ProductoParaVenta } from "~/types/producto";
import { formatearCantidad, esUnidadEntera } from "~/utils/stock";

const authStore = useAuthStore();
const { $api } = useNuxtApp();
const route = useRoute();

const ajustes = ref<Ajuste[]>([]);
const ajustesPending = ref(true);
const showDetailModal = ref(false);
const selectedAjuste = ref<Ajuste | null>(null);
const showCreateModal = ref(false);

const filtroTipo = ref<"TODOS" | "POSITIVO" | "NEGATIVO">("TODOS");

// Filtro por producto cuando se llega desde el aviso de eliminar un
// producto (?productoId=…&producto=…): se muestran solo sus ajustes.
const textoQuery = (v: unknown) =>
  Array.isArray(v) ? String(v[0] ?? "") : String(v ?? "");
const filtroProductoId = ref(textoQuery(route.query.productoId));
const filtroProductoNombre = ref(textoQuery(route.query.producto));

// Si la query cambia estando ya en esta página, aplicar/limpiar el filtro.
watch(
  () => route.query.productoId,
  (v) => {
    filtroProductoId.value = textoQuery(v);
    filtroProductoNombre.value = textoQuery(route.query.producto);
  },
);

// ========================================================
// FORMULARIO DE NUEVO AJUSTE
// ========================================================

const tipoAjuste = ref<"POSITIVO" | "NEGATIVO">("POSITIVO");
const motivoAjuste = ref<
  "DIFERENCIA_CONTEO" | "ERROR_REGISTRO" | "CORRECCION" | "OTRO"
>("DIFERENCIA_CONTEO");
const observacionesAjuste = ref("");
const productosDisponibles = ref<ProductoParaVenta[]>([]);
const productoSeleccionadoId = ref("");
const cantidadAjuste = ref(1);
const formMessage = ref("");

const productoSeleccionado = computed(() =>
  productosDisponibles.value.find((p) => p.id === productoSeleccionadoId.value),
);

const cantidadMinima = computed(() =>
  esUnidadEntera(productoSeleccionado.value?.unidadMedida) ? 1 : 0.001,
);

const pasoCantidad = computed(() =>
  esUnidadEntera(productoSeleccionado.value?.unidadMedida) ? 1 : 0.001,
);

watch(productoSeleccionadoId, () => {
  if (
    esUnidadEntera(productoSeleccionado.value?.unidadMedida) &&
    !Number.isInteger(Number(cantidadAjuste.value))
  ) {
    cantidadAjuste.value = Math.max(
      1,
      Math.round(Number(cantidadAjuste.value) || 1),
    );
  }
});

const loadProductosParaAjuste = async () => {
  try {
    const response = await $api<ApiResponse<ProductoParaVenta[]>>("/productos");
    productosDisponibles.value = response.data;
  } catch (error: any) {
    console.error("Error al cargar productos:", error);
  }
};

const agregarProductoAlAjuste = () => {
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

  const cantidad = Number(cantidadAjuste.value);

  if (cantidad <= 0) {
    formMessage.value = "La cantidad debe ser mayor a 0.";
    return;
  }

  if (esUnidadEntera(producto.unidadMedida) && !Number.isInteger(cantidad)) {
    formMessage.value =
      "La cantidad debe ser un número entero para esta unidad.";
    return;
  }

  if (
    tipoAjuste.value === "NEGATIVO" &&
    cantidad > Number(producto.stockActual)
  ) {
    formMessage.value = `Stock insuficiente. Disponible: ${formatearCantidad(
      producto.stockActual,
      producto.unidadMedida,
    )}`;
    return;
  }

  // Agregar a un array temporal de detalles
  detallesAjuste.value.push({
    productoId: producto.id,
    cantidad: cantidad,
    producto: {
      id: producto.id,
      codigo: producto.codigo,
      nombre: producto.nombre,
      unidadMedida: producto.unidadMedida,
    },
  });

  productoSeleccionadoId.value = "";
  cantidadAjuste.value = 1;
  formMessage.value = "";
};

const eliminarProductoDelAjuste = (index: number) => {
  detallesAjuste.value.splice(index, 1);
};

const detallesAjuste = ref<
  {
    productoId: string;
    cantidad: number;
    producto: {
      id: string;
      codigo: string;
      nombre: string;
      unidadMedida: string;
    };
  }[]
>([]);

const submitAjuste = async () => {
  formMessage.value = "";

  if (detallesAjuste.value.length === 0) {
    formMessage.value = "Agrega al menos un producto al ajuste.";
    return;
  }

  try {
    // Obtener dispositivo activo del usuario
    const dispositivos = await $api<ApiResponse<any[]>>("/dispositivos");
    const dispositivo = dispositivos.data.find((d) => d.estado === "ACTIVO");

    if (!dispositivo) {
      alert("No hay un dispositivo activo disponible para crear el ajuste.");
      return;
    }

    await $api("/ajustes", {
      method: "POST",
      body: {
        dispositivoId: dispositivo.id,
        tipo: tipoAjuste.value,
        motivo: motivoAjuste.value,
        observaciones: observacionesAjuste.value || undefined,
        detalles: detallesAjuste.value.map((d) => ({
          productoId: d.productoId,
          cantidad: d.cantidad,
        })),
      },
    });

    // Limpiar formulario
    tipoAjuste.value = "POSITIVO";
    motivoAjuste.value = "DIFERENCIA_CONTEO";
    observacionesAjuste.value = "";
    detallesAjuste.value = [];
    showCreateModal.value = false;

    await loadAjustes();
  } catch (error: any) {
    alert(error?.data?.message || "No se pudo crear el ajuste");
  }
};

const openCreateModal = () => {
  detallesAjuste.value = [];
  tipoAjuste.value = "POSITIVO";
  motivoAjuste.value = "DIFERENCIA_CONTEO";
  observacionesAjuste.value = "";
  formMessage.value = "";
  showCreateModal.value = true;
  loadProductosParaAjuste();
};

const closeCreateModal = () => {
  showCreateModal.value = false;
  detallesAjuste.value = [];
};

// ========================================================
// DATOS
// ========================================================

const loadAjustes = async () => {
  ajustesPending.value = true;
  try {
    const response = await $api<ApiResponse<Ajuste[]>>("/ajustes");
    ajustes.value = response.data;
  } catch (error: any) {
    console.error("Error al cargar ajustes:", error);
  } finally {
    ajustesPending.value = false;
  }
};

onMounted(() => {
  loadAjustes();
});

const ajustesFiltrados = computed(() => {
  let resultado = ajustes.value;

  if (filtroProductoId.value) {
    resultado = resultado.filter((a) =>
      a.detalles?.some((d) => d.productoId === filtroProductoId.value),
    );
  }

  if (filtroTipo.value === "TODOS") return resultado;
  return resultado.filter((a) => a.tipo === filtroTipo.value);
});

const verDetalle = (ajuste: Ajuste) => {
  selectedAjuste.value = ajuste;
  showDetailModal.value = true;
};

const closeDetailModal = () => {
  showDetailModal.value = false;
  selectedAjuste.value = null;
};

const motivoLabels: Record<string, string> = {
  DIFERENCIA_CONTEO: "Diferencia de conteo",
  ERROR_REGISTRO: "Error de registro",
  CORRECCION: "Corrección",
  OTRO: "Otro",
};

const totalAjustes = computed(() => ajustes.value.length);
const ajustesPositivos = computed(
  () => ajustes.value.filter((a) => a.tipo === "POSITIVO").length,
);
const ajustesNegativos = computed(
  () => ajustes.value.filter((a) => a.tipo === "NEGATIVO").length,
);
</script>

<template>
  <section class="space-y-4">
    <button
      v-if="authStore.isAdmin"
      type="button"
      class="btn-primary"
      @click="openCreateModal"
    >
      Nuevo ajuste
    </button>

    <div class="grid gap-3 sm:gap-4 md:grid-cols-3">
      <div
        class="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-3 py-2 shadow-card ring-1 ring-slate-900/5"
      >
        <p
          class="text-[12px] font-bold uppercase tracking-[0.1em] text-slate-500"
        >
          Total ajustes:
        </p>
        <p
          class="text-2xl font-extrabold tracking-tight tabular-nums text-slate-800"
        >
          {{ totalAjustes }}
        </p>
      </div>

      <div
        class="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-3 py-2 shadow-card ring-1 ring-slate-900/5"
      >
        <p
          class="text-[12px] font-bold uppercase tracking-[0.1em] text-slate-500"
        >
          Positivos:
        </p>
        <p
          class="text-2xl font-extrabold tracking-tight tabular-nums text-emerald-600"
        >
          {{ ajustesPositivos }}
        </p>
      </div>

      <div
        class="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-3 py-2 shadow-card ring-1 ring-slate-900/5"
      >
        <p
          class="text-[12px] font-bold uppercase tracking-[0.1em] text-slate-500"
        >
          Negativos:
        </p>
        <p
          class="text-2xl font-extrabold tracking-tight tabular-nums text-red-600"
        >
          {{ ajustesNegativos }}
        </p>
      </div>
    </div>

    <div
      class="rounded-2xl bg-white px-4 py-3 shadow-card ring-1 ring-slate-900/5"
    >
      <div
        class="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between"
      >
        <div>
          <h2 class="text-lg font-bold tracking-tight text-slate-900">
            Listado de ajustes
          </h2>
          <p class="mt-1 text-sm text-slate-500">
            Consulta el historial de ajustes de inventario.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <div class="flex rounded-xl border border-slate-200 overflow-hidden">
            <button
              v-for="tipo in ['TODOS', 'POSITIVO', 'NEGATIVO']"
              :key="tipo"
              type="button"
              :class="[
                'px-3 py-1.5 text-sm font-medium transition',
                filtroTipo === tipo
                  ? 'bg-green-600 text-white'
                  : 'bg-white text-slate-600 hover:bg-slate-50',
              ]"
              @click="filtroTipo = tipo as any"
            >
              {{
                tipo === "TODOS"
                  ? "Todos"
                  : tipo === "POSITIVO"
                    ? "Positivos"
                    : "Negativos"
              }}
            </button>
          </div>
        </div>

        <div class="text-sm text-slate-500">
          {{
            ajustesPending
              ? "Cargando ajustes..."
              : `${ajustesFiltrados.length} registros`
          }}
        </div>
      </div>

      <div
        v-if="filtroProductoId"
        class="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm text-blue-800"
      >
        <span>
          Mostrando solo los ajustes del producto
          <strong>«{{ filtroProductoNombre || filtroProductoId }}»</strong>.
        </span>
        <NuxtLink
          to="/ajustes-inventario"
          class="font-semibold text-blue-700 underline underline-offset-2 hover:text-blue-900"
        >
          Ver todos
        </NuxtLink>
      </div>

      <div class="mt-6 overflow-x-auto rounded-xl border border-slate-200">
        <table class="min-w-full divide-y divide-slate-200">
          <thead class="bg-slate-50/80">
            <tr
              class="text-left text-xs font-bold uppercase tracking-[0.08em] text-slate-500"
            >
              <th class="px-4 py-3">#</th>
              <th class="px-4 py-3">Tipo</th>
              <th class="px-4 py-3">Motivo</th>
              <th class="px-4 py-3">Productos</th>
              <th class="px-4 py-3">Usuario</th>
              <th class="px-4 py-3">Estado</th>
              <th class="px-4 py-3">Fecha</th>
              <th class="px-4 py-3">Acciones</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 bg-white">
            <tr v-if="!ajustesPending && ajustesFiltrados.length === 0">
              <td
                colspan="8"
                class="px-4 py-10 text-center text-sm text-slate-500"
              >
                No hay ajustes registrados todavía.
              </td>
            </tr>

            <tr
              v-for="ajuste in ajustesFiltrados"
              :key="ajuste.id"
              class="align-center"
            >
              <td class="px-4 py-3">
                <p class="font-medium text-slate-800 text-sm">
                  {{ ajuste.numero.toString() }}
                </p>
              </td>

              <td class="px-4 py-2 text-sm text-slate-600 font-medium">
                <span
                  :class="[
                    'inline-flex rounded-full px-2 py-1 text-xs font-medium',
                    ajuste.tipo === 'POSITIVO'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-red-100 text-red-700',
                  ]"
                >
                  {{ ajuste.tipo }}
                </span>
              </td>

              <td class="px-4 py-3 text-sm text-slate-600">
                {{ motivoLabels[ajuste.motivo] || ajuste.motivo }}
              </td>

              <td class="px-4 py-3 text-sm text-slate-600">
                {{ ajuste.detalles?.length ?? 0 }} items
              </td>

              <td class="px-4 py-3 text-sm text-slate-600">
                {{ ajuste.usuario?.nombre || "—" }}
              </td>

              <td class="px-4 py-2 text-sm text-slate-600 font-medium">
                <span
                  :class="[
                    'inline-flex rounded-full px-2 py-1 text-xs font-medium',
                    ajuste.estado === 'COMPLETADA'
                      ? 'bg-green-100 text-green-700 justify-center'
                      : 'bg-red-100 text-red-700 justify-center w-24',
                  ]"
                >
                  {{ ajuste.estado }}
                </span>
              </td>

              <td class="px-4 py-3 text-sm text-slate-600">
                {{ new Date(ajuste.createdAt).toLocaleDateString("es-CU") }}
              </td>

              <td class="px-4 py-3">
                <div class="flex flex-wrap gap-2">
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                    @click="verDetalle(ajuste)"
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
            <h3
              class="text-2xl font-extrabold tracking-tight tabular-nums text-slate-900"
            >
              Ajuste #{{ selectedAjuste?.numero.toString() }}
            </h3>
            <button type="button" class="btn-close" @click="closeDetailModal">
              ✕
            </button>
          </div>

          <div v-if="selectedAjuste" class="mt-4 space-y-3">
            <div class="grid gap-4 md:grid-cols-2">
              <div>
                <p class="text-sm font-medium text-slate-500">Tipo</p>
                <span
                  :class="[
                    'inline-flex rounded-full px-2 py-1 text-xs font-medium',
                    selectedAjuste.tipo === 'POSITIVO'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-red-100 text-red-700',
                  ]"
                >
                  {{ selectedAjuste.tipo }}
                </span>
              </div>
              <div>
                <p class="text-sm font-medium text-slate-500">Motivo</p>
                <p class="text-slate-800">
                  {{
                    motivoLabels[selectedAjuste.motivo] || selectedAjuste.motivo
                  }}
                </p>
              </div>
              <div>
                <p class="text-sm font-medium text-slate-500">Usuario</p>
                <p class="text-slate-800">
                  {{ selectedAjuste.usuario?.nombre || "—" }}
                </p>
              </div>
              <div>
                <p class="text-sm font-medium text-slate-500">Dispositivo</p>
                <p class="text-slate-800">
                  {{ selectedAjuste.dispositivo?.nombre || "—" }}
                </p>
              </div>
              <div>
                <p class="text-sm font-medium text-slate-500">Estado</p>
                <span
                  :class="[
                    'inline-flex rounded-full px-2 py-1 text-xs font-medium',
                    selectedAjuste.estado === 'COMPLETADA'
                      ? 'bg-green-100 text-green-700'
                      : 'bg-red-100 text-red-700',
                  ]"
                >
                  {{ selectedAjuste.estado }}
                </span>
              </div>
              <div>
                <p class="text-sm font-medium text-slate-500">Fecha</p>
                <p class="text-slate-800">
                  {{
                    new Date(selectedAjuste.createdAt).toLocaleString("es-CU")
                  }}
                </p>
              </div>
            </div>

            <div
              v-if="selectedAjuste.observaciones"
              class="rounded-xl bg-slate-50 p-3"
            >
              <p class="text-sm font-medium text-slate-500">Observaciones</p>
              <p class="text-slate-800">{{ selectedAjuste.observaciones }}</p>
            </div>

            <div class="rounded-2xl border border-slate-200/80 overflow-x-auto">
              <table class="min-w-full divide-y divide-slate-200">
                <thead class="bg-slate-50/80">
                  <tr
                    class="text-left text-xs font-bold uppercase tracking-[0.08em] text-slate-500"
                  >
                    <th class="px-4 py-3">Producto</th>
                    <th class="px-4 py-3">Cantidad</th>
                    <th class="px-4 py-3">Stock anterior</th>
                    <th class="px-4 py-3">Stock nuevo</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 bg-white">
                  <tr
                    v-for="detalle in selectedAjuste.detalles"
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
                      {{
                        formatearCantidad(
                          detalle.stockAnterior,
                          detalle.producto.unidadMedida,
                        )
                      }}
                    </td>
                    <td class="px-4 py-3 text-sm text-slate-600">
                      {{
                        formatearCantidad(
                          detalle.stockNuevo,
                          detalle.producto.unidadMedida,
                        )
                      }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </teleport>

    <!-- Modal de crear ajuste -->
    <teleport to="body">
      <div
        v-if="showCreateModal"
        class="fixed inset-0 z-50 flex items-center justify-center"
      >
        <div
          class="absolute inset-0 bg-slate-950/50 backdrop-blur-sm"
          @click="closeCreateModal"
        ></div>

        <div
          class="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-4 sm:p-6 shadow-2xl"
        >
          <div class="flex items-center justify-between">
            <h3
              class="text-2xl font-extrabold tracking-tight tabular-nums text-slate-900"
            >
              Nuevo ajuste de inventario
            </h3>
            <button type="button" class="btn-close" @click="closeCreateModal">
              ✕
            </button>
          </div>

          <div class="mt-4 space-y-3">
            <div class="grid gap-4 md:grid-cols-2">
              <div>
                <label class="block text-sm font-medium text-slate-700"
                  >Tipo de ajuste</label
                >
                <select
                  v-model="tipoAjuste"
                  class="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="POSITIVO">Positivo (agregar stock)</option>
                  <option value="NEGATIVO">Negativo (reducir stock)</option>
                </select>
              </div>

              <div>
                <label class="block text-sm font-medium text-slate-700"
                  >Motivo</label
                >
                <select
                  v-model="motivoAjuste"
                  class="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="DIFERENCIA_CONTEO">
                    Diferencia de conteo
                  </option>
                  <option value="ERROR_REGISTRO">Error de registro</option>
                  <option value="CORRECCION">Corrección</option>
                  <option value="OTRO">Otro</option>
                </select>
              </div>
            </div>

            <div>
              <label class="block text-sm font-medium text-slate-700"
                >Observaciones (opcional)</label
              >
              <textarea
                v-model="observacionesAjuste"
                rows="2"
                class="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                placeholder="Observaciones adicionales..."
              ></textarea>
            </div>

            <div class="rounded-xl border border-slate-200 p-4">
              <p class="text-sm font-semibold text-slate-700 mb-3">
                Agregar productos
              </p>

              <div class="grid gap-3 md:grid-cols-3">
                <div class="md:col-span-2">
                  <label class="block text-sm font-medium text-slate-700"
                    >Producto</label
                  >
                  <select
                    v-model="productoSeleccionadoId"
                    class="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="">Seleccionar producto...</option>
                    <option
                      v-for="producto in productosDisponibles"
                      :key="producto.id"
                      :value="producto.id"
                    >
                      {{ producto.nombre }} ({{ producto.codigo }}) - Stock:
                      {{
                        formatearCantidad(
                          producto.stockActual,
                          producto.unidadMedida,
                        )
                      }}
                    </option>
                  </select>
                </div>

                <div>
                  <label class="block text-sm font-medium text-slate-700"
                    >Cantidad</label
                  >
                  <input
                    v-model.number="cantidadAjuste"
                    type="number"
                    :min="cantidadMinima"
                    :step="pasoCantidad"
                    class="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div class="mt-3 flex items-center gap-3">
                <button
                  type="button"
                  class="btn-primary"
                  @click="agregarProductoAlAjuste"
                >
                  Agregar producto
                </button>
              </div>

              <p v-if="formMessage" class="mt-2 text-sm text-red-600">
                {{ formMessage }}
              </p>
            </div>

            <!-- Lista de productos agregados -->
            <div
              v-if="detallesAjuste.length > 0"
              class="rounded-2xl border border-slate-200/80 overflow-x-auto"
            >
              <table class="min-w-full divide-y divide-slate-200">
                <thead class="bg-slate-50/80">
                  <tr
                    class="text-left text-xs font-bold uppercase tracking-[0.08em] text-slate-500"
                  >
                    <th class="px-4 py-3">Producto</th>
                    <th class="px-4 py-3">Cantidad</th>
                    <th class="px-4 py-3">Acciones</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 bg-white">
                  <tr v-for="(detalle, index) in detallesAjuste" :key="index">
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
                    <td class="px-4 py-3">
                      <button
                        type="button"
                        class="rounded-lg border border-red-200/70 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                        @click="eliminarProductoDelAjuste(index)"
                      >
                        Eliminar
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div class="flex justify-end gap-2 pt-4">
              <button
                type="button"
                class="btn-secondary"
                @click="closeCreateModal"
              >
                Cancelar
              </button>
              <button type="button" class="btn-primary" @click="submitAjuste">
                Guardar ajuste
              </button>
            </div>
          </div>
        </div>
      </div>
    </teleport>
  </section>
</template>
