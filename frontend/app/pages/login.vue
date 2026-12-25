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
  <div
    class="flex min-h-screen flex-col lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]"
  >
    <!-- Panel de marca (escritorio) -->
    <aside
      class="relative hidden overflow-hidden bg-[#0B1B17] p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14"
    >
      <div
        class="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_15%,rgba(61,139,115,0.32),transparent_45%),radial-gradient(circle_at_85%_85%,rgba(40,112,91,0.22),transparent_40%)]"
      ></div>
      <div
        class="pointer-events-none absolute inset-0 opacity-[0.05]"
        style="background-image: linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px); background-size: 56px 56px;"
      ></div>

      <div class="relative">
        <img src="/QADVA_white.png" class="h-10 w-auto" alt="QADVA" />
      </div>

      <div class="relative max-w-md">
        <p class="text-[11px] font-bold uppercase tracking-[0.2em] text-green-300">
          Control de inventario y ventas
        </p>
        <h2
          class="mt-4 text-4xl font-extrabold leading-[1.08] tracking-tight xl:text-[3.25rem]"
        >
          Tu negocio,<br />claro y en orden.
        </h2>
        <p class="mt-5 text-[15px] leading-relaxed text-white/55">
          Ventas, stock y caja en un solo lugar. Decide con datos y trabaja
          sin hojas sueltas.
        </p>
        <div class="mt-8 flex flex-wrap gap-2">
          <span
            v-for="tema in ['Ventas', 'Inventario', 'Caja']"
            :key="tema"
            class="rounded-full border border-white/10 bg-white/[0.06] px-3.5 py-1.5 text-xs font-semibold text-white/70"
          >
            {{ tema }}
          </span>
        </div>
      </div>

      <p class="relative text-xs font-medium text-white/30">
        QADVA · Sistema de inventario
      </p>
    </aside>

    <!-- Cabecera de marca (móvil) -->
    <div
      class="relative overflow-hidden bg-[#0B1B17] px-4 py-3 text-white sm:px-6 sm:py-4 lg:hidden"
    >
      <div
        class="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(61,139,115,0.3),transparent_60%)]"
      ></div>
      <div class="relative flex items-center justify-between gap-3 sm:gap-4">
        <img src="/QADVA_white.png" class="h-6 w-auto sm:h-8" alt="QADVA" />
        <p
          class="text-right text-[9px] font-bold uppercase leading-tight tracking-[0.18em] text-white/45 sm:text-[10px]"
        >
          Inventario · Ventas<br />Caja
        </p>
      </div>
    </div>

    <!-- Formulario -->
    <main
      class="flex flex-1 items-center justify-center px-5 py-10 sm:px-8 lg:py-12"
    >
      <div class="w-full max-w-[420px]">
        <div class="mb-6">
          <p class="eyebrow">Acceso al panel</p>
          <h1
            class="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl"
          >
            {{
              modo === "setup"
                ? "Configuración inicial"
                : "Bienvenido de nuevo"
            }}
          </h1>
          <p class="mt-2 text-sm leading-relaxed text-slate-500">
            {{
              modo === "setup"
                ? "Crea la cuenta de administrador para empezar a usar el sistema."
                : "Ingresa tus credenciales para continuar."
            }}
          </p>
        </div>

        <div
          class="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card sm:p-7"
        >
          <div
            v-if="modo === 'cargando'"
            class="flex items-center gap-3 py-10 text-sm text-slate-500"
          >
            <span
              class="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-green-600"
            ></span>
            Comprobando configuración...
          </div>

          <form
            v-else-if="modo === 'setup'"
            class="space-y-4"
            @submit.prevent="handleSetup"
          >
            <div>
              <label for="negocioNombre">Nombre del negocio</label>
              <input
                id="negocioNombre"
                v-model="setupForm.negocioNombre"
                type="text"
                autocomplete="organization"
                class="w-full"
              />
            </div>

            <div>
              <label for="nombreAdmin">Nombre del administrador</label>
              <input
                id="nombreAdmin"
                v-model="setupForm.nombre"
                type="text"
                autocomplete="name"
                class="w-full"
              />
            </div>

            <div>
              <label for="usernameSetup">Usuario</label>
              <input
                id="usernameSetup"
                v-model="setupForm.username"
                type="text"
                autocomplete="username"
                class="w-full"
              />
            </div>

            <div>
              <label for="passwordSetup">Contraseña (mínimo 10 caracteres)</label>
              <input
                id="passwordSetup"
                v-model="setupForm.password"
                type="password"
                autocomplete="new-password"
                class="w-full"
              />
            </div>

            <div>
              <label for="confirmarPassword">Repetir contraseña</label>
              <input
                id="confirmarPassword"
                v-model="setupForm.confirmar"
                type="password"
                autocomplete="new-password"
                class="w-full"
              />
            </div>

            <div
              v-if="errorMessage"
              class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {{ errorMessage }}
            </div>

            <button
              type="submit"
              :disabled="loading"
              class="btn-primary w-full py-3"
            >
              {{ loading ? "Configurando..." : "Crear administrador" }}
            </button>
          </form>

          <form v-else class="space-y-5" @submit.prevent="handleLogin">
            <div>
              <label for="username">Usuario</label>
              <input
                id="username"
                v-model="username"
                type="text"
                autocomplete="username"
                placeholder="Introduce tu usuario"
                class="w-full"
              />
            </div>

            <div>
              <label for="password">Contraseña</label>
              <input
                id="password"
                v-model="password"
                type="password"
                autocomplete="current-password"
                placeholder="Introduce tu contraseña"
                class="w-full"
              />
            </div>

            <div
              v-if="errorMessage"
              class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {{ errorMessage }}
            </div>

            <button
              type="submit"
              :disabled="loading"
              class="btn-primary w-full py-3"
            >
              {{ loading ? "Iniciando sesión..." : "Iniciar sesión" }}
            </button>
          </form>
        </div>

        <p class="mt-6 text-center text-xs font-medium text-slate-400">
          Acceso seguro · QADVA
        </p>
      </div>
    </main>
  </div>
</template>
