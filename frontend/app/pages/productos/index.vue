<script setup lang="ts">
definePageMeta({
  middleware: "auth",
});

import type {
  ApiResponse,
  CategoriaResumen,
  PaginatedResponse,
  Producto,
  ProductoBajoStock,
  Proveedor,
  UnidadMedida,
} from "~/types/producto";
import { useConfirm } from "~/composables/useConfirm";

const authStore = useAuthStore();
const { $api } = useNuxtApp();
const { confirm: confirmar } = useConfirm();

const unidadesMedida: UnidadMedida[] = [
  "UNIDAD",
  "KILOGRAMO",
  "GRAMO",
  "LIBRA",
  "LITRO",
  "MILILITRO",
  "METRO",
  "CENTIMETRO",
  "CAJA",
  "PAQUETE",
  "DOCENA",
];

const form = reactive({
  categoriaId: "",
  codigo: "",
  codigoBarras: "",
  nombre: "",
  descripcion: "",
  unidadMedida: "UNIDAD" as UnidadMedida,
  precioCompra: "",
  precioVenta: "",
  stockMinimo: "",
  stockMaximo: "",
});

const editingId = ref<string | null>(null);
const formMessage = ref("");
const accionMessage = ref("");
const showModal = ref(false);

// ========================================================
// BÚSQUEDA Y PAGINACIÓN
// ========================================================

const busqueda = ref("");
const paginaActual = ref(1);
const limitePagina = ref(20);
const totalPaginas = ref(0);
const totalRegistros = ref(0);
const filtroCategoria = ref<string>("TODAS");
const filtroEstado = ref<"ACTIVO" | "INACTIVO">("ACTIVO");

const totalPagesArray = computed(() => {
  const paginas: number[] = [];
  for (let i = 1; i <= totalPaginas.value; i++) {
    paginas.push(i);
  }
  return paginas;
});

let temporizadorBusqueda: ReturnType<typeof setTimeout> | null = null;

// ========================================================
// MODO BAJO STOCK (reposición)
// ========================================================

const modoBajoStock = ref(false);
const productosBajoStock = ref<ProductoBajoStock[]>([]);

const recargarProductosBajoStock = async () => {
  try {
    const response = await $api<{
      success: boolean;
      data: ProductoBajoStock[];
    }>("/productos/bajo-stock");
    productosBajoStock.value = response.data ?? [];
  } catch (error: any) {
    console.error("Error al cargar productos bajo stock:", error);
    productosBajoStock.value = [];
  }
};

// ========================================================
// DATOS
// ========================================================

const productosData = ref<Producto[]>([]);
const productosPending = ref(false);
const categoriasData = ref<CategoriaResumen[]>([]);
const categoriasPending = ref(false);
const totalActivos = ref(0);
const totalInactivos = ref(0);

const loadProductos = async () => {
  const params: Record<string, string | number> = {
    page: paginaActual.value,
    limit: limitePagina.value,
  };

  if (busqueda.value) {
    params.q = busqueda.value;
  }

  if (filtroCategoria.value !== "TODAS") {
    params.categoriaId = filtroCategoria.value;
  }

  params.estado = filtroEstado.value;

  const response = await $api<PaginatedResponse<Producto>>("/productos", {
    query: params,
  });

  totalRegistros.value = response.total;
  totalPaginas.value = response.totalPages;

  return response.data;
};

const loadCategorias = async () => {
  const response = await $api<ApiResponse<CategoriaResumen[]>>("/categorias");
  return response.data;
};

const recargarProductos = async () => {
  productosPending.value = true;
  try {
    productosData.value = (await loadProductos()) ?? [];
  } catch (error: any) {
    console.error("Error al cargar productos:", error);
    productosData.value = [];
  } finally {
    productosPending.value = false;
  }
};

const recargarCategorias = async () => {
  categoriasPending.value = true;
  try {
    categoriasData.value = (await loadCategorias()) ?? [];
  } catch (error: any) {
    console.error("Error al cargar categorías:", error);
    categoriasData.value = [];
  } finally {
    categoriasPending.value = false;
  }
};

const cargarConteosProductos = async () => {
  try {
    const [activos, inactivos] = await Promise.all([
      $api<PaginatedResponse<Producto>>("/productos", {
        query: { page: 1, limit: 1, estado: "ACTIVO" },
      }),
      $api<PaginatedResponse<Producto>>("/productos", {
        query: { page: 1, limit: 1, estado: "INACTIVO" },
      }),
    ]);

    totalActivos.value = activos.total;
    totalInactivos.value = inactivos.total;
  } catch (error: any) {
    console.error("Error al cargar conteo de productos:", error);
  }
};

const aplicarFiltros = () => {
  modoBajoStock.value = false;

  if (paginaActual.value !== 1) {
    paginaActual.value = 1; // el watch de paginación recarga
  } else {
    recargarProductos();
  }
};

const seleccionarEstado = (estado: "ACTIVO" | "INACTIVO") => {
  filtroEstado.value = estado;
  aplicarFiltros();
};

const alternarBajoStock = () => {
  if (modoBajoStock.value) {
    modoBajoStock.value = false;
    recargarProductos();
    return;
  }

  filtroCategoria.value = "TODAS";
  if (paginaActual.value !== 1) {
    paginaActual.value = 1;
  }
  modoBajoStock.value = true;
  recargarProductosBajoStock();
};

onMounted(async () => {
  await Promise.all([
    recargarCategorias(),
    recargarProductos(),
    cargarConteosProductos(),
  ]);
});

// Recarga al cambiar página o límite (salvo en modo bajo stock).
watch([paginaActual, limitePagina], () => {
  if (modoBajoStock.value) return;
  recargarProductos();
});

// Búsqueda con debounce: reinicia a la página 1 y recarga.
watch(busqueda, () => {
  if (temporizadorBusqueda) clearTimeout(temporizadorBusqueda);
  temporizadorBusqueda = setTimeout(() => {
    if (paginaActual.value !== 1) {
      paginaActual.value = 1; // el watch de paginación recarga
    } else {
      recargarProductos();
    }
  }, 300);
});

const productos = computed(() => productosData.value);
const categorias = computed(() => categoriasData.value ?? []);

const money = computed(
  () =>
    new Intl.NumberFormat("es-ES", {
      style: "currency",
      currency: authStore.moneda,
      maximumFractionDigits: 2,
    }),
);

const numberValue = (value: string | number | null | undefined) => {
  if (value === null || value === undefined) {
    return undefined;
  }

  const normalized = String(value).trim();

  if (!normalized) {
    return undefined;
  }

  return Number(normalized);
};

const resetForm = () => {
  form.categoriaId = "";
  form.codigo = "";
  form.codigoBarras = "";
  form.nombre = "";
  form.descripcion = "";
  form.unidadMedida = "UNIDAD";
  form.precioCompra = "";
  form.precioVenta = "";
  form.stockMinimo = "";
  form.stockMaximo = "";
  editingId.value = null;
  formMessage.value = "";
};

const closeModal = () => {
  showModal.value = false;
  resetForm();
};

const fillForm = (producto: Producto) => {
  editingId.value = producto.id;
  form.categoriaId = producto.categoriaId;
  form.codigo = producto.codigo;
  form.codigoBarras = producto.codigoBarras ?? "";
  form.nombre = producto.nombre;
  form.descripcion = producto.descripcion ?? "";
  form.unidadMedida = producto.unidadMedida as UnidadMedida;
  form.precioCompra = String(producto.precioCompra);
  form.precioVenta = String(producto.precioVenta);
  form.stockMinimo = String(producto.stockMinimo);
  form.stockMaximo = producto.stockMaximo ? String(producto.stockMaximo) : "";
  formMessage.value = "";
  showModal.value = true;
};

const openNew = () => {
  resetForm();
  showModal.value = true;
};

const openEdit = async (producto: ProductoBajoStock | Producto) => {
  try {
    const response = await $api<ApiResponse<Producto> | Producto>(
      `/productos/${producto.id}`,
    );
    const productoCompleto = "data" in response ? response.data : response;

    if (productoCompleto) {
      fillForm(productoCompleto);
    }
  } catch (error: any) {
    formMessage.value =
      error?.data?.message ||
      error?.message ||
      "No se pudo cargar el producto";
    showModal.value = true;
  }
};

const submitProducto = async () => {
  formMessage.value = "";

  if (
    !form.categoriaId ||
    !form.codigo ||
    !form.nombre ||
    !form.precioCompra ||
    !form.precioVenta
  ) {
    formMessage.value = "Completa los campos obligatorios.";
    return;
  }

  if (/^\d+$/.test(form.nombre.trim())) {
    formMessage.value = "El nombre del producto no puede ser solo números.";
    return;
  }

  const payload = {
    categoriaId: form.categoriaId,
    codigo: form.codigo.trim(),
    codigoBarras: form.codigoBarras.trim() || undefined,
    nombre: form.nombre.trim(),
    descripcion: form.descripcion.trim() || undefined,
    unidadMedida: form.unidadMedida,
    precioCompra: numberValue(form.precioCompra),
    precioVenta: numberValue(form.precioVenta),
    stockMinimo: numberValue(form.stockMinimo),
    stockMaximo: numberValue(form.stockMaximo),
  };

  const fueEdicion = Boolean(editingId.value);

  try {
    if (fueEdicion) {
      await $api(`/productos/${editingId.value}`, {
        method: "PUT",
        body: payload,
      });
    } else {
      await $api("/productos", {
        method: "POST",
        body: payload,
      });
    }

    // Limpiar filtros para que el producto recién creado/editado se muestre
    // y forzar a recargar los datos.
    busqueda.value = "";
    filtroCategoria.value = "TODAS";
    if (!fueEdicion) filtroEstado.value = "ACTIVO";
    paginaActual.value = 1;
    modoBajoStock.value = false;

    await Promise.all([recargarProductos(), cargarConteosProductos()]);
    closeModal();
  } catch (error: any) {
    formMessage.value =
      error?.data?.message ||
      error?.message ||
      "No se pudo guardar el producto";
  }
};

const reactivarProducto = async (producto: ProductoBajoStock | Producto) => {
  accionMessage.value = "";

  const confirmed = await confirmar({
    title: "Reactivar producto",
    message: `¿Reactivar el producto «${producto.nombre}»? Volverá a estar disponible para las operaciones del sistema.`,
    confirmText: "Reactivar",
    variant: "primary",
  });

  if (!confirmed) return;

  try {
    await $api(`/productos/${producto.id}/reactivar`, {
      method: "PATCH",
    });

    busqueda.value = "";
    filtroCategoria.value = "TODAS";
    paginaActual.value = 1;
    modoBajoStock.value = false;

    await Promise.all([recargarProductos(), cargarConteosProductos()]);
  } catch (error: any) {
    accionMessage.value =
      error?.data?.message ||
      error?.message ||
      "No se pudo reactivar el producto";
  }
};

const eliminarProducto = async (producto: ProductoBajoStock | Producto) => {
  accionMessage.value = "";

  const esInactivo = producto.estado === "INACTIVO";

  const confirmed = await confirmar(
    esInactivo
      ? {
          title: "Eliminar producto",
          message: `¿Eliminar definitivamente el producto «${producto.nombre}»? Esta acción no se puede deshacer.`,
          confirmText: "Eliminar definitivamente",
          variant: "danger",
        }
      : {
          title: "Inactivar producto",
          message: `¿Inactivar el producto «${producto.nombre}»? Dejará de aparecer en la lista de activos y podrá eliminarlo definitivamente desde Inactivos.`,
          confirmText: "Inactivar",
          variant: "warning",
        },
  );

  if (!confirmed) return;

  try {
    await $api(`/productos/${producto.id}`, {
      method: "DELETE",
    });

    if (editingId.value === producto.id) {
      closeModal();
    }

    // Forzar recarga limpiando filtros para que se muestren los datos actualizados.
    busqueda.value = "";
    filtroCategoria.value = "TODAS";
    paginaActual.value = 1;
    modoBajoStock.value = false;

    await Promise.all([recargarProductos(), cargarConteosProductos()]);
  } catch (error: any) {
    accionMessage.value =
      error?.data?.message ||
      error?.message ||
      "No se pudo eliminar el producto";
  }
};

const productosVistas = computed(() => {
  if (modoBajoStock.value) return productosBajoStock.value;
  return productos.value;
});

const stockBajo = computed(
  () =>
    productosVistas.value.filter(
      (producto) =>
        Number(producto.stockActual) <= Number(producto.stockMinimo),
    ).length,
);

const categoriaNombre = (categoriaId: string) => {
  return (
    categorias.value.find((categoria) => categoria.id === categoriaId)
      ?.nombre || "Sin categoría"
  );
};

// ========================================================
// MODAL: REPONER PRODUCTO (NUEVA ENTRADA)
// ========================================================

const showEntradaModal = ref(false);
const entradaProducto = ref<ProductoBajoStock | Producto | null>(null);
const entradaDispositivos = ref<
  { id: string; nombre: string; estado: string }[]
>([]);
const entradaProveedores = ref<Proveedor[]>([]);
const entradaCargando = ref(false);
const entradaGuardando = ref(false);
const entradaMessage = ref("");

const entradaForm = reactive({
  dispositivoId: "",
  proveedorId: "",
  cantidad: 1,
  costoUnitario: 0,
});

const entradaTotal = computed(
  () =>
    Math.max(
      0,
      Number(entradaForm.cantidad || 0) *
        Number(entradaForm.costoUnitario || 0),
    ),
);

const entradaStockPosterior = computed(
  () =>
    Number(entradaProducto.value?.stockActual ?? 0) +
    Math.max(0, Number(entradaForm.cantidad || 0)),
);

const cargarDatosEntrada = async () => {
  entradaCargando.value = true;
  try {
    const [dispositivosResponse, proveedoresResponse] = await Promise.all([
      $api<ApiResponse<{ id: string; nombre: string; estado: string }[]>>(
        "/dispositivos",
      ),
      $api<ApiResponse<Proveedor[]>>("/proveedores"),
    ]);

    entradaDispositivos.value = (dispositivosResponse.data ?? []).filter(
      (d) => d.estado === "ACTIVO",
    );
    entradaProveedores.value = (proveedoresResponse.data ?? []).filter(
      (p) => p.estado === "ACTIVO",
    );

    const cajaPrincipal = entradaDispositivos.value.find(
      (d) => d.nombre?.trim().toLowerCase() === "caja principal",
    );
    entradaForm.dispositivoId =
      cajaPrincipal?.id ?? entradaDispositivos.value[0]?.id ?? "";
  } catch (error: any) {
    entradaMessage.value =
      error?.data?.message ||
      error?.message ||
      "No se pudieron cargar los datos para la entrada.";
  } finally {
    entradaCargando.value = false;
  }
};

const registrarEntradaProducto = async () => {
  if (!entradaProducto.value) return;

  entradaMessage.value = "";

  const cantidad = Number(entradaForm.cantidad);
  if (!Number.isFinite(cantidad) || cantidad <= 0) {
    entradaMessage.value = "La cantidad debe ser mayor que 0.";
    return;
  }

  const costoUnitario = Number(entradaForm.costoUnitario);
  if (!Number.isFinite(costoUnitario) || costoUnitario < 0) {
    entradaMessage.value = "El costo unitario no puede ser negativo.";
    return;
  }

  if (!entradaForm.dispositivoId) {
    entradaMessage.value = "Selecciona un dispositivo.";
    return;
  }

  entradaGuardando.value = true;
  try {
    await $api("/entradas", {
      method: "POST",
      body: {
        proveedorId: entradaForm.proveedorId || undefined,
        dispositivoId: entradaForm.dispositivoId,
        detalles: [
          {
            productoId: entradaProducto.value.id,
            cantidad,
            costoUnitario,
          },
        ],
      },
    });

    showEntradaModal.value = false;
    entradaProducto.value = null;

    await Promise.all([
      modoBajoStock.value
        ? recargarProductosBajoStock()
        : recargarProductos(),
      cargarConteosProductos(),
    ]);
  } catch (error: any) {
    entradaMessage.value =
      error?.data?.message ||
      error?.message ||
      "No se pudo registrar la entrada.";
  } finally {
    entradaGuardando.value = false;
  }
};

const abrirParaReponer = async (producto: ProductoBajoStock | Producto) => {
  entradaProducto.value = producto;
  entradaMessage.value = "";
  entradaForm.proveedorId = "";
  entradaForm.dispositivoId = "";
  entradaForm.cantidad =
    "sugeridoCompra" in producto && producto.sugeridoCompra > 0
      ? producto.sugeridoCompra
      : Math.max(
          1,
          Number(producto.stockMinimo) - Number(producto.stockActual),
        );
  entradaForm.costoUnitario =
    "precioCompra" in producto ? Number(producto.precioCompra) || 0 : 0;
  showEntradaModal.value = true;
  await cargarDatosEntrada();
};

const cerrarEntradaModal = () => {
  if (entradaGuardando.value) return;
  showEntradaModal.value = false;
  entradaProducto.value = null;
  entradaMessage.value = "";
};
</script>

<template>
  <section class="space-y-3">
    <div
      class="rounded-lg bg-gradient-to-r from-green-900 to-green-700 p-2 pl-3 text-white shadow-lg flex items-center"
    >
      <p class="text-sm uppercase tracking-[0.3em] text-slate-300 font-medium">
        Productos
      </p>
    </div>

    <div class="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4">
      <div
        class="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-green-400 bg-white px-3 py-1 shadow-sm ring-1 ring-slate-200"
      >
        <p
          class="min-w-0 truncate text-xs font-medium text-slate-600 sm:text-base"
        >
          Productos activos:
        </p>
        <p class="shrink-0 text-base font-bold text-slate-800 sm:text-lg">
          {{ totalActivos }}
        </p>
      </div>

      <div
        class="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-green-400 bg-white px-3 py-1 shadow-sm ring-1 ring-slate-200"
      >
        <p
          class="min-w-0 truncate text-xs font-medium text-slate-600 sm:text-base"
        >
          Categorías:
        </p>
        <p class="shrink-0 text-base font-bold text-slate-800 sm:text-lg">
          {{ categorias.length }}
        </p>
      </div>

      <div
        class="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-green-400 bg-white px-3 py-1 shadow-sm ring-1 ring-slate-200"
      >
        <p
          class="min-w-0 truncate text-xs font-medium text-slate-600 sm:text-base"
        >
          Stock bajo:
        </p>
        <p class="shrink-0 text-base font-bold text-red-600 sm:text-lg">
          {{ stockBajo }}
        </p>
      </div>

      <div
        class="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-green-400 bg-white px-3 py-1 shadow-sm ring-1 ring-slate-200"
      >
        <p
          class="min-w-0 truncate text-xs font-medium text-slate-600 sm:text-base"
        >
          Productos inactivos:
        </p>
        <p class="shrink-0 text-base font-bold text-slate-800 sm:text-lg">
          {{ totalInactivos }}
        </p>
      </div>
    </div>

    <div class="space-y-3">
      <div
        class="flex items-center gap-5 rounded-lg bg-white p-2 pl-3 shadow-sm ring-1 ring-slate-200"
      >
        <button
          class="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-green-700"
          @click="openNew"
        >
          Agregar producto
        </button>
        <div class="flex-1 max-w-sm">
          <input
            v-model="busqueda"
            type="text"
            placeholder="Buscar por nombre, código o código de barras..."
            class="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-base outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 sm:text-sm"
          />
        </div>
      </div>

      <div class="rounded-lg bg-white p-4 shadow-sm ring-1 ring-slate-200">
        <div
          class="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between"
        >
          <div>
            <h2 class="text-lg font-semibold text-green-800">
              Listado de productos
            </h2>
            <p class="mt-0.5 text-sm text-slate-500">
              Consulta, edita o elimina productos.
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <select
              v-model="filtroCategoria"
              aria-label="Filtrar por categoría"
              class="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-600 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              @change="aplicarFiltros"
            >
              <option value="TODAS">Todas las categorías</option>
              <option
                v-for="categoria in categorias"
                :key="categoria.id"
                :value="categoria.id"
              >
                {{ categoria.nombre }}
              </option>
            </select>

            <div
              class="flex rounded-lg border border-slate-200 overflow-hidden"
            >
              <button
                v-for="estado in ['ACTIVO', 'INACTIVO']"
                :key="estado"
                type="button"
                :class="[
                  'px-3 py-1.5 text-sm font-medium transition',
                  filtroEstado === estado && !modoBajoStock
                    ? 'bg-green-600 text-white'
                    : 'bg-white text-slate-600 hover:bg-slate-50',
                ]"
                @click="seleccionarEstado(estado as 'ACTIVO' | 'INACTIVO')"
              >
                {{ estado === "ACTIVO" ? "Activos" : "Inactivos" }}
              </button>
            </div>

            <button
              type="button"
              class="rounded-lg border px-3 py-1.5 text-sm font-medium transition"
              :class="
                modoBajoStock
                  ? 'border-red-600 bg-red-600 text-white'
                  : 'border-red-200 text-red-700 hover:bg-red-50'
              "
              @click="alternarBajoStock"
            >
              {{ modoBajoStock ? "Ver todos" : "Bajo stock" }}
            </button>
          </div>

          <div class="text-sm text-slate-500">
            {{
              productosPending
                ? "Cargando productos..."
                : `${
                    modoBajoStock
                      ? productosVistas.length
                      : totalRegistros
                  } registros`
            }}
          </div>
        </div>

        <div
          v-if="accionMessage"
          role="alert"
          class="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
        >
          {{ accionMessage }}
        </div>

        <div class="mt-4 overflow-x-auto rounded-lg border border-slate-200">
          <table class="min-w-full divide-y divide-slate-200">
            <thead class="bg-slate-50">
              <tr
                class="text-left text-sm font-semibold uppercase tracking-wide text-green-800"
              >
                <th class="px-4 py-3">Producto</th>
                <th class="px-4 py-3">Código</th>
                <th class="px-4 py-3">Categoría</th>
                <th class="px-4 py-3">Stock</th>
                <th class="px-4 py-3">Precios</th>
                <th class="px-4 py-3">Estado</th>
                <th class="px-4 py-3">Reponer</th>
                <th class="px-4 py-3 justify-center flex">Acciones</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr v-if="!productosPending && productosVistas.length === 0">
                <td
                  colspan="8"
                  class="px-4 py-10 text-center text-sm text-slate-500"
                >
                  No hay productos registrados todavía.
                </td>
              </tr>

              <tr
                v-for="producto in productosVistas"
                :key="producto.id"
                class="align-top"
              >
                <td class="px-4 py-2">
                  <p class="font-semibold text-slate-800">
                    {{ producto.nombre }}
                  </p>
                </td>

                <td class="px-4 py-2">
                  <p class="text-sm text-slate-600 font-medium">
                    {{ producto.codigo }}
                  </p>
                  <p class="text-xs text-slate-400">
                    {{ producto.unidadMedida }}
                  </p>
                </td>

                <td class="px-4 py-2 text-sm text-slate-700 font-medium">
                  {{
                    producto.categoria?.nombre ||
                    categoriaNombre(producto.categoriaId)
                  }}
                </td>

                <td class="px-4 py-2 text-sm text-slate-600">
                  <p class="text-slate-700 font-medium">
                    Actual:
                    <span
                      :class="
                        Number(producto.stockActual) <=
                        Number(producto.stockMinimo)
                          ? 'text-red-600 font-bold'
                          : 'text-slate-700 font-medium'
                      "
                    >
                      {{ producto.stockActual }}
                    </span>
                  </p>
                  <p>Mín: {{ producto.stockMinimo }}</p>
                </td>

                <td class="px-4 py-2 text-sm text-slate-600">
                  <template v-if="'precioCompra' in producto">
                    <p>
                      Compra: {{ money.format(Number(producto.precioCompra)) }}
                    </p>
                  </template>
                  <p v-else>Compra: —</p>

                  <template v-if="'precioVenta' in producto">
                    <p>Venta: {{ money.format(Number(producto.precioVenta)) }}</p>
                  </template>
                  <p v-else>Venta: —</p>
                </td>

                <td class="px-4 py-4 text-sm text-slate-600 font-medium">
                  <span
                    :class="[
                      'inline-flex rounded-full px-2 py-1 text-xs font-medium',
                      producto.estado === 'ACTIVO'
                        ? 'bg-green-100 text-green-700 w-20 justify-center'
                        : 'bg-red-100 text-red-700 w-20 justify-center',
                    ]"
                  >
                    {{ producto.estado }}
                  </span>
                </td>

                <td class="px-4 py-2">
                  <button
                    v-if="
                      Number(producto.stockActual) <=
                      Number(producto.stockMinimo)
                    "
                    type="button"
                    class="rounded-lg border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-medium text-orange-700 transition hover:bg-orange-100"
                    @click="abrirParaReponer(producto)"
                  >
                    Reponer
                  </button>
                  <span v-else class="text-xs text-slate-400"> — </span>
                </td>

                <td class="px-4 py-2">
                  <div v-if="authStore.isAdmin" class="flex  gap-1">
                    <button
                      type="button"
                      class="rounded-lg border border-blue-200 px-2 py-1 text-sm font-medium text-blue-700 transition hover:bg-blue-50"
                      @click="openEdit(producto)"
                    >
                      Editar
                    </button>

                    <button
                      v-if="producto.estado === 'INACTIVO'"
                      type="button"
                      class="rounded-lg border border-green-200 px-2 py-1 text-sm font-medium text-green-700 transition hover:bg-green-50"
                      @click="reactivarProducto(producto)"
                    >
                      Reactivar
                    </button>

                    <button
                      type="button"
                      :class="[
                        'rounded-lg border px-2 py-1 text-sm font-medium transition',
                        producto.estado === 'ACTIVO'
                          ? 'border-amber-200 text-amber-700 hover:bg-amber-50'
                          : 'border-red-200 text-red-700 hover:bg-red-50',
                      ]"
                      @click="eliminarProducto(producto)"
                    >
                      {{ producto.estado === "ACTIVO" ? "Inactivar" : "Eliminar" }}
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- Modal (teleport) -->
    <teleport to="body">
      <div
        v-if="showModal"
        class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
      >
        <div class="absolute inset-0 bg-black/50" @click="closeModal"></div>

        <div
          class="relative flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
          role="dialog"
          aria-modal="true"
          :aria-label="editingId ? 'Editar producto' : 'Nuevo producto'"
        >
          <div
            class="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-6"
          >
            <h3 class="text-lg font-semibold text-green-700 sm:text-xl">
              {{ editingId ? "Editar producto" : "Nuevo producto" }}
            </h3>
            <button
              type="button"
              class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
              aria-label="Cerrar"
              @click="closeModal"
            >
              ✕
            </button>
          </div>

          <form
            class="flex min-h-0 flex-1 flex-col"
            @submit.prevent="submitProducto"
          >
            <div
              class="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3 sm:px-6 sm:py-4"
            >
              <div class="grid gap-3 sm:grid-cols-2">
                <div class="min-w-0">
                  <label class="mb-1.5 block text-sm font-medium text-slate-700"
                    >Categoría *</label
                  >
                  <select
                    v-model="form.categoriaId"
                    class="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-base outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 sm:text-sm"
                  >
                    <option value="">Selecciona una categoría</option>
                    <option
                      v-for="categoria in categorias"
                      :key="categoria.id"
                      :value="categoria.id"
                    >
                      {{ categoria.nombre }}
                    </option>
                  </select>
                </div>

                <div class="min-w-0">
                  <label class="mb-1.5 block text-sm font-medium text-slate-700"
                    >Unidad de medida</label
                  >
                  <select
                    v-model="form.unidadMedida"
                    class="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-base outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 sm:text-sm"
                  >
                    <option
                      v-for="unidad in unidadesMedida"
                      :key="unidad"
                      :value="unidad"
                    >
                      {{ unidad }}
                    </option>
                  </select>
                </div>
              </div>

              <div class="grid gap-3 sm:grid-cols-2">
                <div class="min-w-0">
                  <label class="mb-1.5 block text-sm font-medium text-slate-700"
                    >Código *</label
                  >
                  <input
                    v-model="form.codigo"
                    type="text"
                    class="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-base outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 sm:text-sm"
                  />
                </div>

                <div class="min-w-0">
                  <label class="mb-1.5 block text-sm font-medium text-slate-700"
                    >Código barras</label
                  >
                  <input
                    v-model="form.codigoBarras"
                    type="text"
                    class="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-base outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 sm:text-sm"
                  />
                </div>
              </div>

              <div class="min-w-0">
                <label class="mb-1.5 block text-sm font-medium text-slate-700"
                  >Nombre *</label
                >
                <input
                  v-model="form.nombre"
                  type="text"
                  class="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-base outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 sm:text-sm"
                />
              </div>

              <div class="min-w-0">
                <label class="mb-1.5 block text-sm font-medium text-slate-700"
                  >Descripción</label
                >
                <textarea
                  v-model="form.descripcion"
                  rows="2"
                  class="w-full resize-y rounded-xl border border-slate-300 px-3 py-1.5 text-base outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 sm:text-sm"
                ></textarea>
              </div>

              <div class="grid gap-3 sm:grid-cols-2">
                <div class="min-w-0">
                  <label class="mb-1.5 block text-sm font-medium text-slate-700"
                    >Precio compra *</label
                  >
                  <input
                    v-model="form.precioCompra"
                    type="number"
                    min="0"
                    step="0.01"
                    class="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-base outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 sm:text-sm"
                  />
                </div>

                <div class="min-w-0">
                  <label class="mb-1.5 block text-sm font-medium text-slate-700"
                    >Precio venta *</label
                  >
                  <input
                    v-model="form.precioVenta"
                    type="number"
                    min="0"
                    step="0.01"
                    class="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-base outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 sm:text-sm"
                  />
                </div>
              </div>

              <div class="grid gap-3 sm:grid-cols-2">
                <div class="min-w-0">
                  <label class="mb-1.5 block text-sm font-medium text-slate-700"
                    >Stock mínimo</label
                  >
                  <input
                    v-model="form.stockMinimo"
                    type="number"
                    min="0"
                    step="0.001"
                    class="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-base outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 sm:text-sm"
                  />
                </div>

                <div class="min-w-0">
                  <label class="mb-1.5 block text-sm font-medium text-slate-700"
                    >Stock máximo</label
                  >
                  <input
                    v-model="form.stockMaximo"
                    type="number"
                    min="0"
                    step="0.001"
                    class="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-base outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 sm:text-sm"
                  />
                </div>
              </div>
            </div>

            <div
              class="shrink-0 space-y-2 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:px-6"
            >
              <div
                v-if="formMessage"
                class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
              >
                {{ formMessage }}
              </div>

              <div
                class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"
              >
                <button
                  type="button"
                  class="w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 sm:w-auto"
                  @click="closeModal"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  class="w-full rounded-xl bg-green-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-green-700 sm:w-auto"
                >
                  {{ editingId ? "Actualizar" : "Guardar" }}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </teleport>

    <!-- Modal: Reponer producto (nueva entrada) -->
    <teleport to="body">
      <div
        v-if="showEntradaModal"
        class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
      >
        <div
          class="absolute inset-0 bg-black/50"
          @click="cerrarEntradaModal"
        ></div>

        <div
          class="relative flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
          role="dialog"
          aria-modal="true"
          aria-label="Nueva entrada"
        >
          <div
            class="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-6"
          >
            <div class="min-w-0">
              <h3 class="text-lg font-semibold text-green-700 sm:text-xl">
                Nueva entrada
              </h3>
              <p
                v-if="entradaProducto"
                class="truncate text-sm text-slate-500"
              >
                {{ entradaProducto.nombre }} · {{ entradaProducto.codigo }}
              </p>
            </div>
            <button
              type="button"
              class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
              aria-label="Cerrar"
              :disabled="entradaGuardando"
              @click="cerrarEntradaModal"
            >
              ✕
            </button>
          </div>

          <form
            class="flex min-h-0 flex-1 flex-col"
            @submit.prevent="registrarEntradaProducto"
          >
            <div
              class="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3 sm:px-6 sm:py-4"
            >
              <div
                v-if="entradaProducto"
                class="rounded-xl border border-green-200 bg-green-50 px-3 py-2.5"
              >
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="min-w-0">
                    <p class="truncate text-sm font-semibold text-slate-800">
                      {{ entradaProducto.nombre }}
                    </p>
                    <p class="text-xs text-slate-500">
                      Código: {{ entradaProducto.codigo }}
                    </p>
                  </div>
                  <span
                    :class="[
                      'inline-flex rounded-full px-2 py-1 text-xs font-medium',
                      entradaProducto.estado === 'ACTIVO'
                        ? 'bg-green-100 text-green-700'
                        : 'bg-red-100 text-red-700',
                    ]"
                  >
                    {{ entradaProducto.estado }}
                  </span>
                </div>
                <p class="mt-2 text-xs text-slate-600">
                  Stock actual:
                  <span class="font-semibold text-slate-800">
                    {{ Number(entradaProducto.stockActual).toFixed(3) }}
                  </span>
                  → Stock posterior:
                  <span class="font-semibold text-green-700">
                    {{ entradaStockPosterior.toFixed(3) }}
                  </span>
                </p>
              </div>

              <div class="grid gap-3 sm:grid-cols-2">
                <div class="min-w-0">
                  <label class="mb-1.5 block text-sm font-medium text-slate-700"
                    >Dispositivo *</label
                  >
                  <select
                    v-model="entradaForm.dispositivoId"
                    :disabled="entradaCargando || entradaGuardando"
                    class="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-base outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100 sm:text-sm"
                  >
                    <option value="">
                      {{
                        entradaCargando
                          ? "Cargando dispositivos..."
                          : "Selecciona un dispositivo"
                      }}
                    </option>
                    <option
                      v-for="dispositivo in entradaDispositivos"
                      :key="dispositivo.id"
                      :value="dispositivo.id"
                    >
                      {{ dispositivo.nombre }}
                    </option>
                  </select>
                </div>

                <div class="min-w-0">
                  <label class="mb-1.5 block text-sm font-medium text-slate-700"
                    >Proveedor</label
                  >
                  <select
                    v-model="entradaForm.proveedorId"
                    :disabled="entradaCargando || entradaGuardando"
                    class="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-base outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100 sm:text-sm"
                  >
                    <option value="">Sin proveedor</option>
                    <option
                      v-for="proveedor in entradaProveedores"
                      :key="proveedor.id"
                      :value="proveedor.id"
                    >
                      {{ proveedor.nombre }}
                    </option>
                  </select>
                </div>
              </div>

              <div class="grid gap-3 sm:grid-cols-2">
                <div class="min-w-0">
                  <label class="mb-1.5 block text-sm font-medium text-slate-700"
                    >Cantidad *</label
                  >
                  <input
                    v-model.number="entradaForm.cantidad"
                    type="number"
                    min="0.001"
                    step="0.001"
                    :disabled="entradaGuardando"
                    class="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-base outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100 sm:text-sm"
                  />
                </div>

                <div class="min-w-0">
                  <label class="mb-1.5 block text-sm font-medium text-slate-700"
                    >Costo unitario *</label
                  >
                  <input
                    v-model.number="entradaForm.costoUnitario"
                    type="number"
                    min="0"
                    step="0.01"
                    :disabled="entradaGuardando"
                    class="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-base outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100 sm:text-sm"
                  />
                </div>
              </div>

              <div
                class="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              >
                <span class="font-medium text-slate-600">Total de la entrada</span>
                <span class="text-base font-bold text-green-700">
                  {{ money.format(entradaTotal) }}
                </span>
              </div>
            </div>

            <div
              class="shrink-0 space-y-2 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:px-6"
            >
              <div
                v-if="entradaMessage"
                class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
              >
                {{ entradaMessage }}
              </div>

              <div
                class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"
              >
                <button
                  type="button"
                  class="w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 sm:w-auto"
                  :disabled="entradaGuardando"
                  @click="cerrarEntradaModal"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  class="w-full rounded-xl bg-green-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                  :disabled="
                    entradaGuardando ||
                    entradaCargando ||
                    !entradaForm.dispositivoId
                  "
                >
                  {{
                    entradaGuardando ? "Registrando..." : "Registrar entrada"
                  }}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </teleport>

    <!-- Paginación -->
    <div
      v-if="totalRegistros > 0 && !modoBajoStock"
      class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-4 border-t border-slate-200"
    >
      <div class="text-sm text-slate-600">
        Mostrando
        <span class="font-semibold text-slate-900">
          {{ (paginaActual - 1) * limitePagina + 1 }}
        </span>
        a
        <span class="font-semibold text-slate-900">
          {{
            Math.min(
              paginaActual * limitePagina,
              totalRegistros,
            )
          }}
        </span>
        de
        <span class="font-semibold text-slate-900">{{
          totalRegistros
        }}</span>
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
