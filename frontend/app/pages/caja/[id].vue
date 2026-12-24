<script setup lang="ts">
definePageMeta({
  middleware: "auth",
});

import type { ApiResponse } from "~/types/producto";
import type { CierreCajaDetalle, MetodoPagoCierre } from "~/types/caja";
import { formatearDinero } from "~/utils/dinero";

const route = useRoute();
const authStore = useAuthStore();
const { $api } = useNuxtApp();

const cierre = ref<CierreCajaDetalle | null>(null);
const cargando = ref(true);
const error = ref("");

const money = computed(() => ({
  format: (value: string | number | null | undefined) =>
    formatearDinero(value, authStore.moneda),
}));

const fechaDia = (valor: string | null) => {
  if (!valor) return "—";

  const [anio, mes, dia] = valor.slice(0, 10).split("-");

  return `${dia}/${mes}/${anio}`;
};

const hora = (valor: string | null) =>
  valor
    ? new Date(valor).toLocaleTimeString("es-ES", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

const metodos: Record<MetodoPagoCierre, string> = {
  EFECTIVO: "Efectivo",
  TRANSFERENCIA: "Transferencia",
  TARJETA: "Tarjeta",
  OTRO: "Otro",
};

const cargar = async () => {
  cargando.value = true;
  error.value = "";

  try {
    const response = await $api<ApiResponse<CierreCajaDetalle>>(
      `/cierre-caja/${route.params.id}`,
    );

    cierre.value = response.data;
  } catch (err: any) {
    error.value =
      err?.data?.message ||
      err?.message ||
      "No se pudo cargar el cierre de caja.";
  } finally {
    cargando.value = false;
  }
};

const imprimir = () => window.print();

onMounted(cargar);
</script>

<template>
  <section class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3 print:hidden">
      <NuxtLink
        to="/caja"
        class="text-sm font-semibold text-green-700 hover:underline"
      >
        ← Volver a la caja
      </NuxtLink>

      <button
        type="button"
        class="rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-green-800"
        @click="imprimir"
      >
        Imprimir
      </button>
    </div>

    <div
      v-if="error"
      class="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 print:hidden"
    >
      {{ error }}
    </div>

    <div v-if="cargando" class="text-slate-500 print:hidden">Cargando...</div>

    <article
      v-else-if="cierre"
      class="mx-auto max-w-3xl rounded-lg bg-white p-8 shadow-sm ring-1 ring-slate-200 print:max-w-none print:rounded-none print:p-0 print:shadow-none print:ring-0"
    >
      <header class="border-b border-slate-300 pb-4 text-center">
        <h1 class="text-2xl font-bold text-slate-900">
          {{ authStore.negocioNombre }}
        </h1>
        <p class="mt-1 text-sm text-slate-600">Cierre de caja</p>
        <p class="mt-1 text-sm font-medium text-slate-700">
          {{ fechaDia(cierre.dia) }}
        </p>
      </header>

      <dl class="mt-6 grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt class="text-slate-500">Abierta por</dt>
          <dd class="font-medium text-slate-900">
            {{ cierre.usuarioApertura.nombre }} ({{ hora(cierre.abiertaAt) }})
          </dd>
        </div>
        <div>
          <dt class="text-slate-500">Cerrada por</dt>
          <dd class="font-medium text-slate-900">
            {{ cierre.usuarioCierre?.nombre ?? "—" }}
            ({{ hora(cierre.cerradaAt) }})
          </dd>
        </div>
        <div>
          <dt class="text-slate-500">Fondo inicial</dt>
          <dd class="font-medium text-slate-900">
            {{ money.format(Number(cierre.fondoInicial)) }}
          </dd>
        </div>
        <div>
          <dt class="text-slate-500">Ventas completadas</dt>
          <dd class="font-medium text-slate-900">
            {{ cierre.cantidadVentas }} ·
            {{ money.format(Number(cierre.totalVentas)) }}
          </dd>
        </div>
        <div>
          <dt class="text-slate-500">Ventas anuladas</dt>
          <dd class="font-medium text-slate-900">
            {{ cierre.cantidadAnuladas }} ·
            {{ money.format(Number(cierre.totalAnulado)) }}
          </dd>
        </div>
        <div>
          <dt class="text-slate-500">Ventas en efectivo</dt>
          <dd class="font-medium text-slate-900">
            {{ money.format(Number(cierre.totalEfectivo)) }}
          </dd>
        </div>
        <div>
          <dt class="text-slate-500">Otros métodos de pago</dt>
          <dd class="font-medium text-slate-900">
            {{ money.format(Number(cierre.totalOtros)) }}
          </dd>
        </div>
        <div>
          <dt class="text-slate-500">Efectivo esperado</dt>
          <dd class="font-medium text-slate-900">
            {{ money.format(Number(cierre.efectivoEsperado ?? 0)) }}
          </dd>
        </div>
        <div>
          <dt class="text-slate-500">Efectivo contado</dt>
          <dd class="font-medium text-slate-900">
            {{ money.format(Number(cierre.efectivoContado ?? 0)) }}
          </dd>
        </div>
        <div>
          <dt class="text-slate-500">Diferencia</dt>
          <dd
            class="font-bold"
            :class="Number(cierre.diferencia ?? 0) < 0 ? 'text-red-600' : 'text-green-700'"
          >
            {{ money.format(Number(cierre.diferencia ?? 0)) }}
          </dd>
        </div>
      </dl>

      <div class="mt-6">
        <h2 class="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-600">
          Ventas del día
        </h2>

        <table class="min-w-full text-sm">
          <thead>
            <tr class="border-b border-slate-300 text-left text-slate-500">
              <th class="py-1 pr-2 font-medium">#</th>
              <th class="py-1 pr-2 font-medium">Hora</th>
              <th class="py-1 pr-2 font-medium">Método</th>
              <th class="py-1 pr-2 font-medium">Vendedor</th>
              <th class="py-1 text-right font-medium">Total</th>
              <th class="py-1 text-right font-medium">Estado</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="venta in cierre.ventas"
              :key="venta.id"
              class="border-b border-slate-100 last:border-0"
              :class="venta.estado === 'ANULADA' ? 'text-slate-400 line-through' : ''"
            >
              <td class="py-1 pr-2">{{ venta.numero }}</td>
              <td class="py-1 pr-2">{{ hora(venta.createdAt) }}</td>
              <td class="py-1 pr-2">{{ metodos[venta.metodoPago] ?? venta.metodoPago }}</td>
              <td class="py-1 pr-2">{{ venta.usuario.nombre }}</td>
              <td class="py-1 text-right">{{ money.format(Number(venta.total)) }}</td>
              <td class="py-1 text-right">{{ venta.estado }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div
        v-if="cierre.observaciones || cierre.observacionesCierre"
        class="mt-6 space-y-2 text-sm text-slate-600"
      >
        <p v-if="cierre.observaciones">
          <strong>Apertura:</strong> {{ cierre.observaciones }}
        </p>
        <p v-if="cierre.observacionesCierre">
          <strong>Cierre:</strong> {{ cierre.observacionesCierre }}
        </p>
      </div>

      <div class="mt-12 grid grid-cols-2 gap-10 text-center text-sm text-slate-600">
        <div class="border-t border-slate-400 pt-2">Firma de quien cierra</div>
        <div class="border-t border-slate-400 pt-2">Firma del administrador</div>
      </div>
    </article>
  </section>
</template>
