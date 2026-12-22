<script setup lang="ts">
definePageMeta({
  middleware: "auth",
});

import type { LoginResponse, Negocio } from "~/types/auth";

const authStore = useAuthStore();
const { $api } = useNuxtApp();

const form = reactive({
  passwordActual: "",
  passwordNueva: "",
  confirmar: "",
});

const guardando = ref(false);
const mensaje = ref("");
const errorMessage = ref("");

const cambiarPassword = async () => {
  mensaje.value = "";
  errorMessage.value = "";

  if (!form.passwordActual) {
    errorMessage.value = "Escribe tu contraseña actual.";
    return;
  }

  if (form.passwordNueva.length < 10) {
    errorMessage.value =
      "La nueva contraseña debe tener al menos 10 caracteres.";
    return;
  }

  if (form.passwordNueva !== form.confirmar) {
    errorMessage.value = "Las contraseñas nuevas no coinciden.";
    return;
  }

  if (form.passwordNueva === form.passwordActual) {
    errorMessage.value = "La nueva contraseña debe ser diferente a la actual.";
    return;
  }

  guardando.value = true;

  try {
    const response = await $api<{ success: boolean; data: LoginResponse }>(
      "/auth/password",
      {
        method: "PUT",
        body: {
          passwordActual: form.passwordActual,
          passwordNueva: form.passwordNueva,
        },
      },
    );

    // La contraseña nueva revoca las demás sesiones; el backend devuelve
    // un token nuevo para mantener la sesión actual.
    authStore.establecerSesion(response.data);

    form.passwordActual = "";
    form.passwordNueva = "";
    form.confirmar = "";
    mensaje.value = "Contraseña actualizada correctamente.";
  } catch (error: any) {
    errorMessage.value =
      error?.data?.message ||
      error?.message ||
      "No se pudo actualizar la contraseña.";
  } finally {
    guardando.value = false;
  }
};

// ========================================================
// DATOS DEL NEGOCIO
// ========================================================

const negocioForm = reactive({
  nombre: "",
  nombreComercial: "",
  direccion: "",
  telefono: "",
  moneda: "CUP",
});

const negocioGuardando = ref(false);
const negocioMensaje = ref("");
const negocioError = ref("");

const cargarNegocio = async () => {
  negocioError.value = "";

  try {
    const response = await $api<{ success: boolean; data: Negocio }>(
      "/negocio",
    );

    negocioForm.nombre = response.data.nombre ?? "";
    negocioForm.nombreComercial = response.data.nombreComercial ?? "";
    negocioForm.direccion = response.data.direccion ?? "";
    negocioForm.telefono = response.data.telefono ?? "";
    negocioForm.moneda = response.data.moneda ?? "CUP";
  } catch (error: any) {
    negocioError.value =
      error?.data?.message ||
      error?.message ||
      "No se pudieron cargar los datos del negocio.";
  }
};

const guardarNegocio = async () => {
  negocioMensaje.value = "";
  negocioError.value = "";

  if (negocioForm.nombre.trim().length < 2) {
    negocioError.value =
      "El nombre del negocio debe tener al menos 2 caracteres.";
    return;
  }

  if (!/^[A-Za-z]{3}$/.test(negocioForm.moneda.trim())) {
    negocioError.value =
      "La moneda debe ser un código de 3 letras (por ejemplo CUP).";
    return;
  }

  negocioGuardando.value = true;

  try {
    const response = await $api<{ success: boolean; data: Negocio }>(
      "/negocio",
      {
        method: "PUT",
        body: {
          nombre: negocioForm.nombre.trim(),
          nombreComercial: negocioForm.nombreComercial.trim() || null,
          direccion: negocioForm.direccion.trim() || null,
          telefono: negocioForm.telefono.trim() || null,
          moneda: negocioForm.moneda.trim().toUpperCase(),
        },
      },
    );

    negocioForm.moneda = response.data.moneda;

    if (authStore.usuario) {
      authStore.usuario = {
        ...authStore.usuario,
        negocio: {
          ...authStore.usuario.negocio,
          nombre: response.data.nombre,
          nombreComercial: response.data.nombreComercial,
          direccion: response.data.direccion,
          telefono: response.data.telefono,
          moneda: response.data.moneda,
        },
      };
    }

    negocioMensaje.value = "Datos del negocio actualizados correctamente.";
  } catch (error: any) {
    negocioError.value =
      error?.data?.message ||
      error?.message ||
      "No se pudieron guardar los datos del negocio.";
  } finally {
    negocioGuardando.value = false;
  }
};

onMounted(cargarNegocio);
</script>

<template>
  <section class="space-y-4">
    <div
      class="rounded-lg bg-gradient-to-r from-green-900 to-green-700 p-2 pl-3 text-white shadow-lg flex items-center"
    >
      <p class="text-sm uppercase tracking-[0.3em] text-white font-medium">
        Mi perfil
      </p>
    </div>

    <div class="flex gap-6 lg:grid-cols-2">
      <div
        class="rounded-lg bg-white pt-3 px-4 shadow-sm ring-1 ring-slate-200 w-1/3"
      >
        <h3 class="text-lg font-semibold text-green-800 mb-2">
          Datos de la cuenta
        </h3>

        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4">
            <dt class="text-slate-500">Nombre</dt>
            <dd class="font-medium text-slate-900">
              {{ authStore.usuario?.nombre }}
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-slate-500">Usuario</dt>
            <dd class="font-medium text-slate-900">
              {{ authStore.usuario?.username }}
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-slate-500">Rol</dt>
            <dd class="font-medium text-slate-900">
              {{ authStore.usuario?.rol }}
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-slate-500">Negocio</dt>
            <dd class="font-medium text-slate-900">
              {{ authStore.negocioNombre }}
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-slate-500">Moneda</dt>
            <dd class="font-medium text-slate-900">{{ authStore.moneda }}</dd>
          </div>
        </dl>
      </div>

      <div
        class="rounded-lg bg-white py-3 px-4 shadow-sm ring-1 ring-slate-200 w-"
      >
        <h3 class="text-lg font-semibold text-green-800 mb-2">
          Cambiar contraseña
        </h3>

        <p
          class="mb-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-800"
        >
          Si estás usando la contraseña por defecto de una versión anterior,
          cámbiala ahora por una contraseña segura de al menos 10 caracteres.
        </p>

        <form class="space-y-4" @submit.prevent="cambiarPassword">
          <div class="flex justify-around gap-8">
            <div>
              <label
                for="passwordActual"
                class="block text-sm font-medium text-slate-700 mb-1"
              >
                Contraseña actual
              </label>
              <input
                id="passwordActual"
                v-model="form.passwordActual"
                type="password"
                autocomplete="current-password"
                class="w-full rounded-lg border border-slate-300 px-4 py-1 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label
                for="passwordNueva"
                class="block text-sm font-medium text-slate-700 mb-1"
              >
                Nueva contraseña (mínimo 10 caracteres)
              </label>
              <input
                id="passwordNueva"
                v-model="form.passwordNueva"
                type="password"
                autocomplete="new-password"
                class="w-full rounded-lg border border-slate-300 px-4 py-1 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label
                for="confirmarNueva"
                class="block text-sm font-medium text-slate-700 mb-1"
              >
                Repetir nueva contraseña
              </label>
              <input
                id="confirmarNueva"
                v-model="form.confirmar"
                type="password"
                autocomplete="new-password"
                class="w-full rounded-lg border border-slate-300 px-4 py-1 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <div class="flex gap-10 justify-center">
            <div
              v-if="errorMessage"
              class="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
            >
              {{ errorMessage }}
            </div>

            <div
              v-if="mensaje"
              class="rounded-lg bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-700"
            >
              {{ mensaje }}
            </div>

            <button
              type="submit"
              :disabled="guardando"
              class="h-10 w-2/4 rounded-lg bg-green-700 px-2 py-1 font-semibold text-white transition hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {{ guardando ? "Guardando..." : "Actualizar contraseña" }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <div
      v-if="authStore.isAdmin"
      class="rounded-lg bg-white p-6 shadow-sm ring-1 ring-slate-200"
    >
      <h3 class="text-lg font-semibold text-green-800 mb-1">
        Datos del negocio
      </h3>
      <p class="mb-4 text-sm text-slate-500">
        Esta información aparece en la aplicación y en los documentos impresos.
      </p>

      <form class="space-y-4" @submit.prevent="guardarNegocio">
        <div class="grid gap-4 sm:grid-cols-3">
          <div>
            <label
              for="negocioNombre"
              class="block text-sm font-medium text-slate-700 mb-1"
            >
              Nombre del negocio
            </label>
            <input
              id="negocioNombre"
              v-model="negocioForm.nombre"
              type="text"
              class="w-full rounded-lg border border-slate-300 px-4 py-1 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label
              for="negocioNombreComercial"
              class="block text-sm font-medium text-slate-700 mb-1"
            >
              Nombre comercial (opcional)
            </label>
            <input
              id="negocioNombreComercial"
              v-model="negocioForm.nombreComercial"
              type="text"
              class="w-full rounded-lg border border-slate-300 px-4 py-1 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label
              for="negocioDireccion"
              class="block text-sm font-medium text-slate-700 mb-1"
            >
              Dirección (opcional)
            </label>
            <input
              id="negocioDireccion"
              v-model="negocioForm.direccion"
              type="text"
              class="w-full rounded-lg border border-slate-300 px-4 py-1 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>
        <div class="grid gap-4 sm:grid-cols-3 items-end">
          <div>
            <label
              for="negocioTelefono"
              class="block text-sm font-medium text-slate-700 mb-1"
            >
              Teléfono (opcional)
            </label>
            <input
              id="negocioTelefono"
              v-model="negocioForm.telefono"
              type="text"
              class="w-full rounded-lg border border-slate-300 px-4 py-1 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div
            v-if="negocioError"
            class="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
          >
            {{ negocioError }}
          </div>

          <div
            v-if="negocioMensaje"
            class="rounded-lg bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-700"
          >
            {{ negocioMensaje }}
          </div>

          <button
            type="submit"
            :disabled="negocioGuardando"
            class="h-10 rounded-lg bg-green-700 px-2 py-1 font-semibold text-white transition hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {{
              negocioGuardando ? "Guardando..." : "Guardar datos del negocio"
            }}
          </button>
        </div>
      </form>
    </div>
  </section>
</template>
