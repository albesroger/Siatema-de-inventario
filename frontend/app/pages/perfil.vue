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
    <div class="grid gap-5 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      <article
        class="rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-card"
      >
        <div class="flex items-center gap-4 border-b border-slate-100 pb-5">
          <span
            class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-green-50 text-base font-extrabold text-green-700 ring-1 ring-green-100"
          >
            {{ (authStore.usuario?.nombre || "U").charAt(0).toUpperCase() }}
          </span>
          <div class="min-w-0">
            <h3
              class="truncate text-lg font-bold tracking-tight text-slate-900"
            >
              {{ authStore.usuario?.nombre }}
            </h3>
            <p class="truncate text-sm text-slate-500">
              {{ authStore.usuario?.username }}
            </p>
          </div>
        </div>

        <dl class="mt-5 space-y-3 text-sm">
          <div class="flex justify-between gap-4">
            <dt class="text-slate-500">Nombre</dt>
            <dd class="font-semibold text-slate-900">
              {{ authStore.usuario?.nombre }}
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-slate-500">Usuario</dt>
            <dd class="font-semibold text-slate-900">
              {{ authStore.usuario?.username }}
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-slate-500">Rol</dt>
            <dd>
              <span
                class="inline-flex rounded-full bg-green-50 px-2.5 py-0.5 text-xs font-bold text-green-700 ring-1 ring-inset ring-green-200"
              >
                {{ authStore.usuario?.rol }}
              </span>
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-slate-500">Negocio</dt>
            <dd class="font-semibold text-slate-900">
              {{ authStore.negocioNombre }}
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-slate-500">Moneda</dt>
            <dd class="font-mono text-xs font-semibold text-slate-700">
              {{ authStore.moneda }}
            </dd>
          </div>
        </dl>
      </article>

      <article
        class="rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-card"
      >
        <h3 class="text-lg font-bold tracking-tight text-slate-900">
          Cambiar contraseña
        </h3>
        <p class="mt-1 text-sm text-slate-500">
          Usa una contraseña segura de al menos 10 caracteres.
        </p>

        <p
          class="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-800"
        >
          Si estás usando la contraseña por defecto de una versión anterior,
          cámbiala ahora por una contraseña segura de al menos 10 caracteres.
        </p>

        <form class="mt-2 space-y-4" @submit.prevent="cambiarPassword">
          <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <div>
              <label for="passwordActual"
                >Contraseña actual</label
              >
              <input
                id="passwordActual"
                v-model="form.passwordActual"
                type="password"
                autocomplete="current-password"
                class="w-full"
              />
            </div>

            <div>
              <label for="passwordNueva"
                >Nueva contraseña</label
              >
              <input
                id="passwordNueva"
                v-model="form.passwordNueva"
                type="password"
                autocomplete="new-password"
                class="w-full"
              />
            </div>

            <div>
              <label for="confirmarNueva"
                >Repetir contraseña</label
              >
              <input
                id="confirmarNueva"
                v-model="form.confirmar"
                type="password"
                autocomplete="new-password"
                class="w-full"
              />
            </div>
          </div>

          <div
            v-if="errorMessage"
            class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {{ errorMessage }}
          </div>

          <div
            v-if="mensaje"
            class="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
          >
            {{ mensaje }}
          </div>

          <div class="flex justify-end">
            <button type="submit" :disabled="guardando" class="btn-primary">
              {{ guardando ? "Guardando..." : "Actualizar contraseña" }}
            </button>
          </div>
        </form>
      </article>
    </div>

    <article
      v-if="authStore.isAdmin"
      class="rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-card"
    >
      <h3 class="text-lg font-bold tracking-tight text-slate-900">
        Datos del negocio
      </h3>
      <p class="mt-1 text-sm text-slate-500">
        Esta información aparece en la aplicación y en los documentos impresos.
      </p>

      <form class="mt-5 space-y-4" @submit.prevent="guardarNegocio">
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label for="negocioNombre">Nombre del negocio</label>
            <input
              id="negocioNombre"
              v-model="negocioForm.nombre"
              type="text"
              class="w-full"
            />
          </div>

          <div>
            <label for="negocioNombreComercial"
              >Nombre comercial (opcional)</label
            >
            <input
              id="negocioNombreComercial"
              v-model="negocioForm.nombreComercial"
              type="text"
              class="w-full"
            />
          </div>

          <div>
            <label for="negocioDireccion">Dirección (opcional)</label>
            <input
              id="negocioDireccion"
              v-model="negocioForm.direccion"
              type="text"
              class="w-full"
            />
          </div>

          <div>
            <label for="negocioTelefono">Teléfono (opcional)</label>
            <input
              id="negocioTelefono"
              v-model="negocioForm.telefono"
              type="text"
              class="w-full"
            />
          </div>
        </div>

        <div
          v-if="negocioError"
          class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {{ negocioError }}
        </div>

        <div
          v-if="negocioMensaje"
          class="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
        >
          {{ negocioMensaje }}
        </div>

        <div class="flex justify-end">
          <button
            type="submit"
            :disabled="negocioGuardando"
            class="btn-primary"
          >
            {{
              negocioGuardando ? "Guardando..." : "Guardar datos del negocio"
            }}
          </button>
        </div>
      </form>
    </article>
  </section>
</template>
