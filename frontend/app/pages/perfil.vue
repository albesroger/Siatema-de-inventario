<script setup lang="ts">
definePageMeta({
  middleware: "auth",
});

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
    errorMessage.value = "La nueva contraseña debe tener al menos 10 caracteres.";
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
    await $api("/auth/password", {
      method: "PUT",
      body: {
        passwordActual: form.passwordActual,
        passwordNueva: form.passwordNueva,
      },
    });

    form.passwordActual = "";
    form.passwordNueva = "";
    form.confirmar = "";
    mensaje.value = "Contraseña actualizada correctamente.";
  } catch (error: any) {
    errorMessage.value =
      error?.data?.message || error?.message || "No se pudo actualizar la contraseña.";
  } finally {
    guardando.value = false;
  }
};
</script>

<template>
  <section class="space-y-6">
    <div
      class="rounded-lg bg-gradient-to-r from-green-900 to-green-700 p-2 pl-3 text-white shadow-lg flex items-center"
    >
      <p class="text-sm uppercase tracking-[0.3em] text-slate-300 text-white font-medium">
        Mi perfil
      </p>
    </div>

    <div class="grid gap-6 lg:grid-cols-2">
      <div class="rounded-lg bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <h3 class="text-lg font-semibold text-green-800 mb-4">Datos de la cuenta</h3>

        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4">
            <dt class="text-slate-500">Nombre</dt>
            <dd class="font-medium text-slate-900">{{ authStore.usuario?.nombre }}</dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-slate-500">Usuario</dt>
            <dd class="font-medium text-slate-900">{{ authStore.usuario?.username }}</dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-slate-500">Rol</dt>
            <dd class="font-medium text-slate-900">{{ authStore.usuario?.rol }}</dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-slate-500">Negocio</dt>
            <dd class="font-medium text-slate-900">{{ authStore.negocioNombre }}</dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-slate-500">Moneda</dt>
            <dd class="font-medium text-slate-900">{{ authStore.moneda }}</dd>
          </div>
        </dl>
      </div>

      <div class="rounded-lg bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <h3 class="text-lg font-semibold text-green-800 mb-4">Cambiar contraseña</h3>

        <p class="mb-4 rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800">
          Si estás usando la contraseña por defecto de una versión anterior,
          cámbiala ahora por una contraseña segura de al menos 10 caracteres.
        </p>

        <form class="space-y-4" @submit.prevent="cambiarPassword">
          <div>
            <label for="passwordActual" class="block text-sm font-medium text-slate-700 mb-1">
              Contraseña actual
            </label>
            <input
              id="passwordActual"
              v-model="form.passwordActual"
              type="password"
              autocomplete="current-password"
              class="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label for="passwordNueva" class="block text-sm font-medium text-slate-700 mb-1">
              Nueva contraseña (mínimo 10 caracteres)
            </label>
            <input
              id="passwordNueva"
              v-model="form.passwordNueva"
              type="password"
              autocomplete="new-password"
              class="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label for="confirmarNueva" class="block text-sm font-medium text-slate-700 mb-1">
              Repetir nueva contraseña
            </label>
            <input
              id="confirmarNueva"
              v-model="form.confirmar"
              type="password"
              autocomplete="new-password"
              class="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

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
            class="w-full rounded-lg bg-green-700 px-4 py-3 font-semibold text-white transition hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {{ guardando ? "Guardando..." : "Actualizar contraseña" }}
          </button>
        </form>
      </div>
    </div>
  </section>
</template>
