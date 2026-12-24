<script setup lang="ts">
definePageMeta({
  middleware: "auth",
});

import type { ApiResponse } from "~/types/producto";
import type { CierreCaja, EstadoCaja } from "~/types/caja";
import { useConfirm } from "~/composables/useConfirm";
import { formatearDinero } from "~/utils/dinero";

const authStore = useAuthStore();
const { $api } = useNuxtApp();
const { confirm: confirmar } = useConfirm();

const estadoCaja = ref<EstadoCaja | null>(null);
const historial = ref<CierreCaja[]>([]);
const cargando = ref(true);
const procesando = ref(false);
const error = ref("");
const mensaje = ref("");

const apertura = reactive({
  fondoInicial: "",
  observaciones: "",
});

const cierreForm = reactive({
  efectivoContado: "",
  observaciones: "",
});

const money = computed(() => ({
  format: (value: string | number | null | undefined) =>
    formatearDinero(value, authStore.moneda),
}));

const hora = (valor: string | null) =>
  valor
    ? new Date(valor).toLocaleTimeString("es-ES", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

// `dia` llega como YYYY-MM-DD; se formatea sin pasar por Date para evitar
// desplazamientos por zona horaria.
const fechaDia = (valor: string | null) => {
  if (!valor) return "—";

  const [anio, mes, dia] = valor.slice(0, 10).split("-");

  return `${dia}/${mes}/${anio}`;
};

const cargarHistorial = async () => {
  try {
    const response = await $api<ApiResponse<CierreCaja[]>>("/cierre-caja");
    historial.value = response.data;
  } catch (err: any) {
    console.error("Error al cargar el historial de caja:", err);
  }
};

const cargar = async () => {
  cargando.value = true;
  error.value = "";

  try {
    const response = await $api<ApiResponse<EstadoCaja>>("/cierre-caja/actual");
    estadoCaja.value = response.data;

    if (response.data.estado === "SIN_ABRIR") {
      apertura.fondoInicial = response.data.fondoInicialSugerido ?? "0";
    }

    if (response.data.estado === "ABIERTA" && response.data.cierre) {
      cierreForm.efectivoContado =
        response.data.cierre.efectivoEsperado ?? "";
    }

    if (authStore.isAdmin) {
      await cargarHistorial();
    }
  } catch (err: any) {
    error.value =
      err?.data?.message ||
      err?.message ||
      "No se pudo consultar el estado de la caja.";
  } finally {
    cargando.value = false;
  }
};

const abrirCaja = async () => {
  mensaje.value = "";
  error.value = "";

  const fondo = Number(apertura.fondoInicial || 0);

  if (!Number.isFinite(fondo) || fondo < 0) {
    error.value = "El fondo inicial debe ser un número mayor o igual a 0.";
    return;
  }

  procesando.value = true;

  try {
    await $api("/cierre-caja/abrir", {
      method: "POST",
      body: {
        fondoInicial: fondo,
        observaciones: apertura.observaciones.trim() || undefined,
      },
    });

    mensaje.value = "Caja abierta correctamente.";
    apertura.observaciones = "";
    await cargar();
  } catch (err: any) {
    error.value =
      err?.data?.message || err?.message || "No se pudo abrir la caja.";
  } finally {
    procesando.value = false;
  }
};

const cerrarCaja = async () => {
  const actual = estadoCaja.value;

  if (!actual?.cierre) return;

  const contado = Number(cierreForm.efectivoContado || 0);

  if (!Number.isFinite(contado) || contado < 0) {
    error.value = "El efectivo contado debe ser un número mayor o igual a 0.";
    return;
  }

  const confirmado = await confirmar({
    title: "Cerrar caja",
    message: `¿Cerrar la caja del ${fechaDia(actual.cierre.dia)} con ${money.value.format(
      contado,
    )} en efectivo? Esta acción no se puede deshacer.`,
    confirmText: "Cerrar caja",
    variant: "warning",
  });

  if (!confirmado) return;

  mensaje.value = "";
  error.value = "";
  procesando.value = true;

  try {
    await $api(`/cierre-caja/${actual.cierre.id}/cerrar`, {
      method: "POST",
      body: {
        efectivoContado: contado,
        observaciones: cierreForm.observaciones.trim() || undefined,
      },
    });

    mensaje.value = "Caja cerrada correctamente.";
    cierreForm.observaciones = "";
    await cargar();
  } catch (err: any) {
    error.value =
      err?.data?.message || err?.message || "No se pudo cerrar la caja.";
  } finally {
    procesando.value = false;
  }
};

onMounted(cargar);
</script>

<template>
  <section class="space-y-6">
    <div
      class="rounded-lg bg-gradient-to-r from-green-900 to-green-700 p-2 pl-3 text-white shadow-lg flex items-center"
    >
      <p class="text-sm uppercase tracking-[0.3em] text-white font-medium">
        Caja
      </p>
    </div>

    <div
      v-if="error"
      class="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
    >
      {{ error }}
    </div>

    <div
      v-if="mensaje"
      class="rounded-lg bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-700"
    >
      {{ mensaje }}
    </div>

    <div v-if="cargando" class="rounded-lg bg-white p-6 text-slate-500 shadow-sm ring-1 ring-slate-200">
      Cargando estado de la caja...
    </div>

    <template v-else-if="estadoCaja">
      <!-- =====================================================
           SIN ABRIR
           ===================================================== -->
      <div
        v-if="estadoCaja.estado === 'SIN_ABRIR'"
        class="rounded-lg bg-white p-6 shadow-sm ring-1 ring-slate-200"
      >
        <h2 class="text-lg font-semibold text-green-800">Abrir caja</h2>
        <p class="mt-1 text-sm text-slate-500">
          Indica el fondo inicial (efectivo con el que empieza la caja). Sin
          una caja abierta no se pueden registrar ventas.
        </p>

        <p
          v-if="estadoCaja.fondoInicialSugerido"
          class="mt-3 inline-flex rounded-lg bg-green-50 border border-green-200 px-3 py-2 text-sm text-green-800"
        >
          Sugerido según el último cierre:
          {{ money.format(Number(estadoCaja.fondoInicialSugerido)) }}
        </p>

        <form class="mt-5 grid gap-4 sm:grid-cols-2" @submit.prevent="abrirCaja">
          <div>
            <label for="fondoInicial" class="block text-sm font-medium text-slate-700 mb-1">
              Fondo inicial
            </label>
            <input
              id="fondoInicial"
              v-model="apertura.fondoInicial"
              type="number"
              min="0"
              step="0.01"
              class="w-full rounded-lg border border-slate-300 px-4 py-1 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label for="observacionesApertura" class="block text-sm font-medium text-slate-700 mb-1">
              Observaciones (opcional)
            </label>
            <input
              id="observacionesApertura"
              v-model="apertura.observaciones"
              type="text"
              maxlength="500"
              class="w-full rounded-lg border border-slate-300 px-4 py-1 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div class="sm:col-span-2">
            <button
              type="submit"
              :disabled="procesando"
              class="rounded-lg bg-green-700 px-4 py-2 font-semibold text-white transition hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {{ procesando ? "Abriendo..." : "Abrir caja" }}
            </button>
          </div>
        </form>
      </div>

      <!-- =====================================================
           ABIERTA
           ===================================================== -->
      <template v-else-if="estadoCaja.estado === 'ABIERTA' && estadoCaja.cierre">
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div class="rounded-lg border border-green-400 bg-white p-4 shadow-sm ring-1 ring-slate-200">
            <p class="text-sm text-slate-500">Fondo inicial</p>
            <p class="text-xl font-bold text-slate-900">
              {{ money.format(Number(estadoCaja.cierre.fondoInicial)) }}
            </p>
          </div>
          <div class="rounded-lg border border-green-400 bg-white p-4 shadow-sm ring-1 ring-slate-200">
            <p class="text-sm text-slate-500">Ventas en efectivo</p>
            <p class="text-xl font-bold text-slate-900">
              {{ money.format(Number(estadoCaja.cierre.totalEfectivo)) }} 
            </p>
          </div>
          <div class="rounded-lg border border-green-400 bg-white p-4 shadow-sm ring-1 ring-slate-200">
            <p class="text-sm text-slate-500">Otros métodos de pago</p>
            <p class="text-xl font-bold text-slate-900">
              {{ money.format(Number(estadoCaja.cierre.totalOtros)) }}
            </p>
          </div>
          <div class="rounded-lg border border-green-400 bg-white p-4 shadow-sm ring-1 ring-slate-200">
            <p class="text-sm text-slate-500">Efectivo esperado</p>
            <p class="text-xl font-bold text-slate-900">
              {{ money.format(Number(estadoCaja.cierre.efectivoEsperado ?? 0)) }}
            </p>
          </div>
        </div>

        <div class="grid gap-6 lg:grid-cols-3">
          <div class="rounded-lg bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <h2 class="text-lg font-semibold text-green-800 mb-3">Sesión abierta</h2>
            <dl class="space-y-2 text-sm">
              <div class="flex justify-between gap-4">
                <dt class="text-slate-500">Día</dt>
                <dd class="font-medium text-slate-900">{{ fechaDia(estadoCaja.cierre.dia) }}</dd>
              </div>
              <div class="flex justify-between gap-4">
                <dt class="text-slate-500">Abierta</dt>
                <dd class="font-medium text-slate-900">
                  {{ hora(estadoCaja.cierre.abiertaAt) }} ·
                  {{ estadoCaja.cierre.usuarioApertura.nombre }}
                </dd>
              </div>
              <div class="flex justify-between gap-4">
                <dt class="text-slate-500">Ventas completadas</dt>
                <dd class="font-medium text-slate-900">{{ estadoCaja.cierre.cantidadVentas }}</dd>
              </div>
              <div class="flex justify-between gap-4">
                <dt class="text-slate-500">Ventas anuladas</dt>
                <dd class="font-medium text-slate-900">
                  {{ estadoCaja.cierre.cantidadAnuladas }}
                  ({{ money.format(Number(estadoCaja.cierre.totalAnulado)) }})
                </dd>
              </div>
              <div class="flex justify-between gap-4">
                <dt class="text-slate-500">Total vendido</dt>
                <dd class="font-medium text-slate-900">
                  {{ money.format(Number(estadoCaja.cierre.totalVentas)) }}
                </dd>
              </div>
            </dl>

            <p
              v-if="estadoCaja.cierre.observaciones"
              class="mt-4 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-sm text-slate-600"
            >
              {{ estadoCaja.cierre.observaciones }}
            </p>
          </div>

          <div
            v-if="authStore.isAdmin"
            class="rounded-lg bg-white p-6 shadow-sm ring-1 ring-slate-200 lg:col-span-2"
          >
            <h2 class="text-lg font-semibold text-green-800">Cerrar caja</h2>
            <p class="mt-1 text-sm text-slate-500">
              Cuenta el efectivo físico y compáralo con el esperado. El cierre
              guarda una foto de los totales y bloquea las ventas de la sesión.
            </p>

            <form class="mt-4 grid gap-4 sm:grid-cols-2" @submit.prevent="cerrarCaja">
              <div>
                <label for="efectivoContado" class="block text-sm font-medium text-slate-700 mb-1">
                  Efectivo contado
                </label>
                <input
                  id="efectivoContado"
                  v-model="cierreForm.efectivoContado"
                  type="number"
                  min="0"
                  step="0.01"
                  class="w-full rounded-lg border border-slate-300 px-4 py-1 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label for="observacionesCierre" class="block text-sm font-medium text-slate-700 mb-1">
                  Observaciones (opcional)
                </label>
                <input
                  id="observacionesCierre"
                  v-model="cierreForm.observaciones"
                  type="text"
                  maxlength="500"
                  class="w-full rounded-lg border border-slate-300 px-4 py-1 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div class="sm:col-span-2">
                <button
                  type="submit"
                  :disabled="procesando"
                  class="rounded-lg bg-red-700 px-4 py-2 font-semibold text-white transition hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {{ procesando ? "Cerrando..." : "Cerrar caja" }}
                </button>
              </div>
            </form>
          </div>

          <div
            v-else
            class="rounded-lg bg-amber-50 border border-amber-200 p-6 text-sm text-amber-800 lg:col-span-2"
          >
            Solo un administrador puede cerrar la caja. Puedes seguir
            registrando ventas mientras la sesión esté abierta.
          </div>
        </div>
      </template>

      <!-- =====================================================
           CERRADA
           ===================================================== -->
      <template v-else-if="estadoCaja.cierre">
        <div class="rounded-lg bg-white p-6 shadow-sm ring-1 ring-slate-200">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 class="text-lg font-semibold text-green-800">
                Caja cerrada · {{ fechaDia(estadoCaja.cierre.dia) }}
              </h2>
              <p class="mt-1 text-sm text-slate-500">
                No se pueden registrar ni anular ventas de este día.
              </p>
            </div>

            <NuxtLink
              v-if="authStore.isAdmin"
              :to="`/caja/${estadoCaja.cierre.id}`"
              class="rounded-lg border border-green-700 px-4 py-2 text-sm font-semibold text-green-800 transition hover:bg-green-50"
            >
              Ver e imprimir cierre
            </NuxtLink>
          </div>

          <dl class="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-sm">
            <div>
              <dt class="text-slate-500">Fondo inicial</dt>
              <dd class="text-lg font-semibold text-slate-900">
                {{ money.format(Number(estadoCaja.cierre.fondoInicial)) }}
              </dd>
            </div>
            <div>
              <dt class="text-slate-500">Efectivo contado</dt>
              <dd class="text-lg font-semibold text-slate-900">
                {{ money.format(Number(estadoCaja.cierre.efectivoContado ?? 0)) }}
              </dd>
            </div>
            <div>
              <dt class="text-slate-500">Efectivo esperado</dt>
              <dd class="text-lg font-semibold text-slate-900">
                {{ money.format(Number(estadoCaja.cierre.efectivoEsperado ?? 0)) }}
              </dd>
            </div>
            <div>
              <dt class="text-slate-500">Diferencia</dt>
              <dd
                class="text-lg font-bold"
                :class="Number(estadoCaja.cierre.diferencia ?? 0) < 0 ? 'text-red-600' : 'text-green-700'"
              >
                {{ money.format(Number(estadoCaja.cierre.diferencia ?? 0)) }}
              </dd>
            </div>
          </dl>

          <p class="mt-4 text-sm text-slate-600">
            {{ estadoCaja.cierre.cantidadVentas }} ventas completadas por
            {{ money.format(Number(estadoCaja.cierre.totalVentas)) }} ·
            {{ estadoCaja.cierre.cantidadAnuladas }} anuladas.
          </p>

          <p
            v-if="estadoCaja.cierre.observacionesCierre"
            class="mt-3 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-sm text-slate-600"
          >
            {{ estadoCaja.cierre.observacionesCierre }}
          </p>
        </div>
      </template>
    </template>

    <!-- =====================================================
         HISTORIAL
         ===================================================== -->
    <div
      v-if="authStore.isAdmin"
      class="rounded-lg bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-5"
    >
      <h2 class="text-lg font-semibold text-green-800 mb-3">Historial de cierres</h2>

      <div v-if="historial.length === 0" class="text-sm text-slate-500">
        Todavía no hay cierres de caja.
      </div>

      <div v-else class="overflow-x-auto">
        <table class="min-w-full text-sm">
          <thead>
            <tr class="border-b border-slate-200 text-left text-slate-500">
              <th class="px-3 py-2 font-medium">Día</th>
              <th class="px-3 py-2 font-medium">Estado</th>
              <th class="px-3 py-2 font-medium text-right">Fondo</th>
              <th class="px-3 py-2 font-medium text-right">Ventas</th>
              <th class="px-3 py-2 font-medium text-right">Contado</th>
              <th class="px-3 py-2 font-medium text-right">Diferencia</th>
              <th class="px-3 py-2 font-medium">Cerró</th>
              <th class="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="cierre in historial"
              :key="cierre.id"
              class="border-b border-slate-100 last:border-0"
            >
              <td class="px-3 py-2 font-medium text-slate-900">{{ fechaDia(cierre.dia) }}</td>
              <td class="px-3 py-2">
                <span
                  class="rounded-full px-2 py-0.5 text-xs font-semibold"
                  :class="
                    cierre.estado === 'ABIERTA'
                      ? 'bg-green-100 text-green-800'
                      : 'bg-slate-100 text-slate-700'
                  "
                >
                  {{ cierre.estado }}
                </span>
              </td>
              <td class="px-3 py-2 text-right">{{ money.format(Number(cierre.fondoInicial)) }}</td>
              <td class="px-3 py-2 text-right">{{ money.format(Number(cierre.totalVentas)) }}</td>
              <td class="px-3 py-2 text-right">
                {{ cierre.efectivoContado ? money.format(Number(cierre.efectivoContado)) : "—" }}
              </td>
              <td
                class="px-3 py-2 text-right font-semibold"
                :class="Number(cierre.diferencia ?? 0) < 0 ? 'text-red-600' : 'text-green-700'"
              >
                {{ cierre.diferencia ? money.format(Number(cierre.diferencia)) : "—" }}
              </td>
              <td class="px-3 py-2 text-slate-600">
                {{ cierre.usuarioCierre?.nombre ?? "—" }}
              </td>
              <td class="px-3 py-2 text-right">
                <NuxtLink
                  :to="`/caja/${cierre.id}`"
                  class="text-sm font-semibold text-green-700 hover:underline"
                >
                  Ver
                </NuxtLink>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>
