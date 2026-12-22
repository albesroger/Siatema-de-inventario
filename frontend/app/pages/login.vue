<script setup lang="ts">
import type { LoginResponse } from "~/types/auth";

definePageMeta({
  middleware: "guest",
  layout: "auth",
});

const authStore = useAuthStore();
const { $api } = useNuxtApp();

const modo = ref<"cargando" | "login" | "setup">("cargando");

const username = ref("");
const password = ref("");

const setupForm = reactive({
  negocioNombre: "Mi Negocio",
  nombre: "Administrador",
  username: "admin",
  password: "",
  confirmar: "",
});

const loading = ref(false);
const errorMessage = ref("");

onMounted(async () => {
  try {
    const response = await $api<{
      success: boolean;
      data: { requiereConfiguracion: boolean };
    }>("/auth/setup-status");

    modo.value = response.data.requiereConfiguracion ? "setup" : "login";
  } catch {
    // Si falla la comprobación, se muestra el login normal.
    modo.value = "login";
  }
});

const handleLogin = async () => {
  errorMessage.value = "";

  if (!username.value || !password.value) {
    errorMessage.value = "Completa usuario y contraseña";
    return;
  }

  loading.value = true;

  try {
    await authStore.login({
      username: username.value,
      password: password.value,
    });

    await navigateTo("/");
  } catch (error: any) {
    errorMessage.value =
      error?.data?.message ||
      error?.message ||
      "Usuario o contraseña incorrectos";
  } finally {
    loading.value = false;
  }
};

const handleSetup = async () => {
  errorMessage.value = "";

  if (
    setupForm.nombre.trim().length < 2 ||
    setupForm.username.trim().length < 3
  ) {
    errorMessage.value = "Completa el nombre y el usuario del administrador.";
    return;
  }

  if (setupForm.password.length < 10) {
    errorMessage.value = "La contraseña debe tener al menos 10 caracteres.";
    return;
  }

  if (setupForm.password !== setupForm.confirmar) {
    errorMessage.value = "Las contraseñas no coinciden.";
    return;
  }

  loading.value = true;

  try {
    const response = await $api<{
      success: boolean;
      data: LoginResponse;
    }>("/auth/setup", {
      method: "POST",
      body: {
        negocioNombre: setupForm.negocioNombre.trim() || undefined,
        nombre: setupForm.nombre.trim(),
        username: setupForm.username.trim(),
        password: setupForm.password,
      },
    });

    authStore.establecerSesion(response.data);

    await navigateTo("/");
  } catch (error: any) {
    errorMessage.value =
      error?.data?.message ||
      error?.message ||
      "No se pudo completar la configuración inicial.";
  } finally {
    loading.value = false;
  }
};
</script>

<template>
  <div class="flex min-h-screen items-center justify-center px-4">
    <div class="w-full max-w-md">
      <div class="bg-white rounded-2xl shadow-2xl shadow-green-300 p-8">
        <div class="text-center mb-1 flex flex-col items-center gap-1">
          <div class="flex items-center gap-2">
            <img src="/Logo.png" class="h-20 w-auto" />
          </div>
          <h1 class="text-2xl font-bold text-green-600">
            {{ modo === "setup" ? "Configuración inicial" : "Iniciar sesión" }}
          </h1>

          <p class="text-green-700">
            {{ modo === "setup" ? "Crea el administrador del sistema" : "" }}
          </p>
        </div>

        <div
          v-if="modo === 'cargando'"
          class="py-8 text-center text-sm text-slate-500"
        >
          Comprobando configuración...
        </div>

        <form
          v-else-if="modo === 'setup'"
          class="space-y-4"
          @submit.prevent="handleSetup"
        >
          <div>
            <label
              for="negocioNombre"
              class="block text-sm font-medium text-slate-700 mb-1"
            >
              Nombre del negocio
            </label>

            <input
              id="negocioNombre"
              v-model="setupForm.negocioNombre"
              type="text"
              autocomplete="organization"
              class="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label
              for="nombreAdmin"
              class="block text-sm font-medium text-slate-700 mb-1"
            >
              Nombre del administrador
            </label>

            <input
              id="nombreAdmin"
              v-model="setupForm.nombre"
              type="text"
              autocomplete="name"
              class="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label
              for="usernameSetup"
              class="block text-sm font-medium text-slate-700 mb-1"
            >
              Usuario
            </label>

            <input
              id="usernameSetup"
              v-model="setupForm.username"
              type="text"
              autocomplete="username"
              class="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label
              for="passwordSetup"
              class="block text-sm font-medium text-slate-700 mb-1"
            >
              Contraseña (mínimo 10 caracteres)
            </label>

            <input
              id="passwordSetup"
              v-model="setupForm.password"
              type="password"
              autocomplete="new-password"
              class="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label
              for="confirmarPassword"
              class="block text-sm font-medium text-slate-700 mb-1"
            >
              Repetir contraseña
            </label>

            <input
              id="confirmarPassword"
              v-model="setupForm.confirmar"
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

          <button
            type="submit"
            :disabled="loading"
            class="w-full rounded-lg bg-green-600 px-4 py-3 font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {{ loading ? "Configurando..." : "Crear administrador" }}
          </button>
        </form>

        <form v-else class="space-y-5" @submit.prevent="handleLogin">
          <div>
            <label
              for="username"
              class="block text-md font-medium text-slate-700 mb-2"
            >
              Usuario
            </label>

            <input
              id="username"
              v-model="username"
              type="text"
              autocomplete="username"
              placeholder="Introduce tu usuario"
              class="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label
              for="password"
              class="block text-md font-medium text-slate-700 mb-2"
            >
              Contraseña
            </label>

            <input
              id="password"
              v-model="password"
              type="password"
              autocomplete="current-password"
              placeholder="Introduce tu contraseña"
              class="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div
            v-if="errorMessage"
            class="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
          >
            {{ errorMessage }}
          </div>

          <button
            type="submit"
            :disabled="loading"
            class="w-full rounded-lg bg-green-600 px-4 py-3 font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {{ loading ? "Iniciando sesión..." : "Iniciar sesión" }}
          </button>
        </form>
      </div>
    </div>
  </div>
</template>
