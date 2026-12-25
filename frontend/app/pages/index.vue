<script setup lang="ts">
definePageMeta({
  middleware: "auth",
});

import type { ApiResponse, DashboardStats } from "~/types/producto";
import { formatearDinero } from "~/utils/dinero";
import { formatearCantidad } from "~/utils/stock";

const authStore = useAuthStore();
const { $api } = useNuxtApp();

const stats = ref<DashboardStats | null>(null);
const statsPending = ref(true);
const periodo = ref<"dia" | "semana" | "mes">("dia");

const loadStats = async () => {
  statsPending.value = true;
  try {
    const response = await $api<ApiResponse<DashboardStats>>(
      `/dashboard?periodo=${periodo.value}`,
    );
    stats.value = response.data;
  } catch (error: any) {
    console.error("Error al cargar estadísticas:", error);
  } finally {
    statsPending.value = false;
  }
};

onMounted(() => {
  loadStats();
});

watch(periodo, () => {
  loadStats();
});

const money = computed(() => ({
  format: (value: string | number | null | undefined) =>
    formatearDinero(value, authStore.moneda),
}));

const metodoPagoLabels: Record<string, string> = {
  EFECTIVO: "Efectivo",
  TRANSFERENCIA: "Transferencia",
  TARJETA: "Tarjeta",
  OTRO: "Otro",
};

const metodoPagoColors: Record<string, string> = {
  EFECTIVO: "bg-green-100 text-green-700",
  TRANSFERENCIA: "bg-blue-100 text-blue-700",
  TARJETA: "bg-purple-100 text-purple-700",
  OTRO: "bg-gray-100 text-gray-700",
};

const tipoMovimientoLabels: Record<string, string> = {
  INVENTARIO_INICIAL: "Inventario inicial",
  ENTRADA: "Entrada",
  VENTA: "Venta",
  SALIDA: "Salida",
  AJUSTE_POSITIVO: "Ajuste positivo",
  AJUSTE_NEGATIVO: "Ajuste negativo",
};

const tipoMovimientoColors: Record<string, string> = {
  INVENTARIO_INICIAL: "bg-gray-100 text-gray-700",
  ENTRADA: "bg-green-100 text-green-700",
  VENTA: "bg-blue-100 text-blue-700",
  SALIDA: "bg-orange-100 text-orange-700",
  AJUSTE_POSITIVO: "bg-emerald-100 text-emerald-700",
  AJUSTE_NEGATIVO: "bg-red-100 text-red-700",
};
</script>

<template>
  <section class="space-y-3">
    <div
      class="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm"
    >
      <button
        v-for="opcion in [
          { value: 'dia', label: 'Hoy' },
          { value: 'semana', label: 'Esta semana' },
          { value: 'mes', label: 'Este mes' },
        ]"
        :key="opcion.value"
        type="button"
        class="rounded-xl px-3.5 py-1.5 text-sm font-semibold transition"
        :class="
          periodo === opcion.value
            ? 'bg-slate-900 text-white shadow-sm'
            : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
        "
        @click="periodo = opcion.value as any"
      >
        {{ opcion.label }}
      </button>
    </div>

    <!-- Indicadores principales -->
    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <article
        class="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-card"
      >
        <div class="flex items-center justify-between gap-3">
          <p
            class="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500"
          >
            Ventas totales
          </p>
          <span
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-green-50 text-green-700 ring-1 ring-green-100"
          >
            <svg
              aria-hidden="true"
              class="h-[18px] w-[18px]"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              viewBox="0 0 24 24"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M2.25 18.75a60.07 60.07 0 0 1 15.8 2.1c.72.2 1.45-.34 1.45-1.1v-2.5M3.75 4.5v.75A.75.75 0 0 1 3 6h-.75m0 0v-.38c0-.62.5-1.12 1.13-1.12H20.25M2.25 6v9m18-10.5v.75c0 .41.34.75.75.75h.75m-1.5-1.5h.38c.62 0 1.12.5 1.12 1.13v9.75c0 .62-.5 1.12-1.12 1.12h-.38m1.5-1.5H21a.75.75 0 0 0-.75.75v.75m0 0H3.75m0 0h-.38a1.13 1.13 0 0 1-1.12-1.13V15m1.5 1.5v-.75A.75.75 0 0 0 3 15h-.75M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm3 0h.01v.01H18V10.5Zm-12 0h.01v.01H6V10.5Z"
              />
            </svg>
          </span>
        </div>
        <p
          class="mt-2 truncate text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums"
        >
          {{ statsPending ? "..." : money.format(stats?.ventas.total || 0) }}
        </p>
        <p class="mt-1 text-xs font-medium text-slate-500">
          {{
            statsPending ? "" : `${stats?.ventas.cantidad || 0} transacciones`
          }}
        </p>
      </article>

      <article
        class="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-card"
      >
        <div class="flex items-center justify-between gap-3">
          <p
            class="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500"
          >
            Entradas
          </p>
          <span
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100"
          >
            <svg
              aria-hidden="true"
              class="h-[18px] w-[18px]"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              viewBox="0 0 24 24"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M12 3v12m0 0 4-4m-4 4-4-4M4.5 19.5h15"
              />
            </svg>
          </span>
        </div>
        <p
          class="mt-2 truncate text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums"
        >
          {{ statsPending ? "..." : money.format(stats?.entradas.total || 0) }}
        </p>
        <p class="mt-1 text-xs font-medium text-slate-500">
          {{ statsPending ? "" : `${stats?.entradas.cantidad || 0} registros` }}
        </p>
      </article>

      <article
        class="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-card"
      >
        <div class="flex items-center justify-between gap-3">
          <p
            class="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500"
          >
            Salidas
          </p>
          <span
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 ring-1 ring-amber-100"
          >
            <svg
              aria-hidden="true"
              class="h-[18px] w-[18px]"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              viewBox="0 0 24 24"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M12 15V3m0 0 4 4m-4-4-4 4M4.5 19.5h15"
              />
            </svg>
          </span>
        </div>
        <p
          class="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums"
        >
          {{ statsPending ? "..." : stats?.salidas.cantidad || 0 }}
        </p>
        <p class="mt-1 text-xs font-medium text-slate-500">
          Registros de salida
        </p>
      </article>

      <article
        class="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-card"
      >
        <div class="flex items-center justify-between gap-3">
          <p
            class="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500"
          >
            Ajustes
          </p>
          <span
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-700 ring-1 ring-rose-100"
          >
            <svg
              aria-hidden="true"
              class="h-[18px] w-[18px]"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              viewBox="0 0 24 24"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M4 6h9m4 0h3M4 12h2m4 0h10M4 18h9m4 0h3M15 4v4M8 10v4M15 16v4"
              />
            </svg>
          </span>
        </div>
        <p
          class="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums"
        >
          {{ statsPending ? "..." : stats?.ajustes.cantidad || 0 }}
        </p>
        <p class="mt-1 text-xs font-medium text-slate-500">
          Correcciones de stock
        </p>
      </article>
    </div>

    <!-- Gráfico + estado del catálogo -->
    <div
      class="grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,0.85fr)]"
    >
      <section
        class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card sm:p-6"
      >
        <div>
          <h3 class="text-base font-bold text-slate-900">
            Ventas de los últimos 7 días
          </h3>
          <p class="mt-1 text-sm text-slate-500">
            Ingresos diarios registrados en el período.
          </p>
        </div>

        <div
          v-if="statsPending"
          class="mt-6 flex items-center gap-3 text-sm text-slate-500"
        >
          <span
            class="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-green-600"
          ></span>
          Cargando...
        </div>
        <div
          v-else-if="!stats?.ventasPorDia"
          class="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center text-sm text-slate-500"
        >
          No hay datos
        </div>
        <div v-else class="mt-6 space-y-4">
          <div
            v-for="dia in stats.ventasPorDia"
            :key="dia.fecha"
            class="grid grid-cols-[76px_minmax(0,1fr)_auto] items-center gap-3 sm:grid-cols-[104px_minmax(0,1fr)_150px]"
          >
            <span class="text-xs font-semibold text-slate-500 tabular-nums">
              {{ dia.fecha }}
            </span>
            <div class="h-2.5 overflow-hidden rounded-full bg-slate-100">
              <div
                class="h-full rounded-full bg-gradient-to-r from-green-600 to-green-400 transition-all duration-500"
                :style="{
                  width:
                    dia.total > 0
                      ? `${Math.max(
                          4,
                          (dia.total /
                            Math.max(
                              ...stats.ventasPorDia.map((d) => d.total),
                              1,
                            )) *
                            100,
                        )}%`
                      : '0%',
                }"
              ></div>
            </div>
            <div class="text-right leading-tight">
              <p class="text-sm font-bold text-slate-900 tabular-nums">
                {{ money.format(dia.total) }}
              </p>
              <p class="text-[11px] font-medium text-slate-400">
                {{ dia.cantidad }} ventas
              </p>
            </div>
          </div>
        </div>
      </section>

      <aside
        class="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card sm:p-6"
      >
        <div
          class="pointer-events-none absolute inset-0 "
        ></div>
        <div class="relative flex h-full flex-col">
          <p
            class="text-[13px] font-bold uppercase tracking-[0.16em] "
          >
            Inventario
          </p>
          <h3 class="text-lg font-bold tracking-tight">
            Estado del catálogo
          </h3>

          <div class="mt-6 grid grid-cols-2 gap-3">
            <div class="rounded-2xl border border-green-500 p-4">
              <p class="text-3xl font-extrabold tracking-tight text-green-600 tabular-nums">
                {{ statsPending ? "..." : stats?.productos.total || 0 }}
              </p>
              <p
                class="mt-1 text-[12px] font-semibold uppercase tracking-wide text-green/45"
              >
                Activos
              </p>
            </div>
            <div class="rounded-2xl border  border-red-500 p-4">
              <p
                class="text-3xl font-extrabold tracking-tight text-red-600 tabular-nums"
              >
                {{ statsPending ? "..." : stats?.productos.stockBajo || 0 }}
              </p>
              <p
                class="mt-1 text-[12px] font-semibold uppercase tracking-wide text-red/45"
              >
                Stock bajo
              </p>
            </div>
          </div>

          <NuxtLink
            to="/productos"
            class="mt-6 inline-flex items-center gap-2 self-start text-normal font-semibold text-slate-900 transition hover:text-green-500"
          >
            Ver productos
            <svg
              aria-hidden="true"
              class="h-4 w-4"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              viewBox="0 0 24 24"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M13.5 4.5 21 12l-7.5 7.5M21 12H3"
              />
            </svg>
          </NuxtLink>
        </div>
      </aside>
    </div>

    <!-- Productos más vendidos -->
    <section
      class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card sm:p-6"
    >
      <div>
        <h3 class="text-base font-bold text-slate-900">
          Productos más vendidos
        </h3>
        <p class="mt-1 text-sm text-slate-500">
          Los artículos con mayor salida en el período seleccionado.
        </p>
      </div>

      <div v-if="statsPending" class="mt-6 text-sm text-slate-500">
        Cargando...
      </div>
      <div
        v-else-if="!stats?.ventas.topProductos.length"
        class="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center text-sm text-slate-500"
      >
        No hay datos
      </div>
      <div v-else class="mt-5 overflow-x-auto">
        <table class="min-w-full text-left">
          <thead>
            <tr
              class="border-b border-slate-200 text-[11px] font-bold uppercase tracking-[0.08em] text-slate-400"
            >
              <th class="pb-3 pr-4 font-bold">#</th>
              <th class="pb-3 pr-4 font-bold">Producto</th>
              <th class="pb-3 pr-4 font-bold">Código</th>
              <th class="pb-3 pr-4 text-right font-bold">Precio</th>
              <th class="pb-3 pr-4 text-right font-bold">Cantidad vendida</th>
              <th class="pb-3 text-right font-bold">Stock actual</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr
              v-for="(producto, index) in stats.ventas.topProductos"
              :key="producto.codigo"
              class="transition-colors hover:bg-slate-50/70"
            >
              <td
                class="py-3.5 pr-4 text-sm font-semibold text-slate-400 tabular-nums"
              >
                {{ index + 1 }}
              </td>
              <td class="py-3.5 pr-4 text-sm font-semibold text-slate-900">
                {{ producto.nombre }}
              </td>
              <td
                class="py-3.5 pr-4 font-mono text-xs font-medium text-slate-500"
              >
                {{ producto.codigo }}
              </td>
              <td
                class="py-3.5 pr-4 text-right text-sm text-slate-600 tabular-nums"
              >
                {{ money.format(producto.precioVenta) }}
              </td>
              <td
                class="py-3.5 pr-4 text-right text-sm font-bold text-slate-900 tabular-nums"
              >
                {{
                  formatearCantidad(producto.cantidad, producto.unidadMedida)
                }}
              </td>
              <td
                class="py-3.5 text-right text-sm font-semibold tabular-nums"
                :class="
                  producto.stockActual <= 0 ? 'text-red-600' : 'text-slate-500'
                "
              >
                {{
                  formatearCantidad(producto.stockActual, producto.unidadMedida)
                }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- Movimientos recientes -->
    <section
      class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card sm:p-6"
    >
      <div>
        <h3 class="text-base font-bold text-slate-900">
          Movimientos recientes
        </h3>
        <p class="mt-1 text-sm text-slate-500">
          Últimas entradas, salidas y ajustes registrados.
        </p>
      </div>

      <div v-if="statsPending" class="mt-6 text-sm text-slate-500">
        Cargando...
      </div>
      <div
        v-else-if="!stats?.movimientosRecientes.length"
        class="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center text-sm text-slate-500"
      >
        No hay movimientos en este período
      </div>
      <div v-else class="mt-5 overflow-x-auto">
        <table class="min-w-full text-left">
          <thead>
            <tr
              class="border-b border-slate-200 text-[11px] font-bold uppercase tracking-[0.08em] text-slate-400"
            >
              <th class="pb-3 pr-4 font-bold">Tipo</th>
              <th class="pb-3 pr-4 font-bold">Producto</th>
              <th class="pb-3 pr-4 text-right font-bold">Cantidad</th>
              <th class="pb-3 pr-4 text-right font-bold">Stock anterior</th>
              <th class="pb-3 pr-4 text-right font-bold">Stock posterior</th>
              <th class="pb-3 font-bold">Fecha</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr
              v-for="movimiento in stats.movimientosRecientes"
              :key="movimiento.id"
              class="transition-colors hover:bg-slate-50/70"
            >
              <td class="py-3.5 pr-4">
                <span
                  :class="[
                    'inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold',
                    tipoMovimientoColors[movimiento.tipo] ||
                      'bg-gray-100 text-gray-700',
                  ]"
                >
                  {{ tipoMovimientoLabels[movimiento.tipo] || movimiento.tipo }}
                </span>
              </td>
              <td class="py-3.5 pr-4 text-sm font-semibold text-slate-900">
                {{ movimiento.producto.nombre }}
                <span
                  class="block font-mono text-[11px] font-medium text-slate-400"
                >
                  {{ movimiento.producto.codigo }}
                </span>
              </td>
              <td
                class="py-3.5 pr-4 text-right text-sm text-slate-600 tabular-nums"
              >
                {{
                  formatearCantidad(
                    movimiento.cantidad,
                    movimiento.producto.unidadMedida,
                  )
                }}
              </td>
              <td
                class="py-3.5 pr-4 text-right text-sm text-slate-500 tabular-nums"
              >
                {{
                  formatearCantidad(
                    movimiento.stockAnterior,
                    movimiento.producto.unidadMedida,
                  )
                }}
              </td>
              <td
                class="py-3.5 pr-4 text-right text-sm font-semibold text-slate-800 tabular-nums"
              >
                {{
                  formatearCantidad(
                    movimiento.stockPosterior,
                    movimiento.producto.unidadMedida,
                  )
                }}
              </td>
              <td class="py-3.5 text-sm text-slate-500">
                {{ new Date(movimiento.createdAt).toLocaleString("es-CU") }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </section>
</template>
