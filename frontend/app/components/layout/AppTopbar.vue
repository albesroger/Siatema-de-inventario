<script setup lang="ts">
const authStore = useAuthStore();
const emit = defineEmits<{
  (e: "toggle-sidebar"): void;
}>();
</script>

<template>
  <header
    class="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 py-1 backdrop-blur sm:px-6"
  >
    <div class="flex min-w-0 items-center gap-3">
      <button
        type="button"
        class="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 lg:hidden"
        aria-label="Abrir menú"
        @click="emit('toggle-sidebar')"
      >
        <span class="block h-0.5 w-5 bg-current"></span>
        <span class="mt-1 block h-0.5 w-5 bg-current"></span>
        <span class="mt-1 block h-0.5 w-5 bg-current"></span>
      </button>

      <div class="min-w-0">
        <p class="truncate text-sm font-medium text-slate-500">{{ authStore.negocioNombre }}</p>
        <h2 class="truncate text-base font-semibold text-slate-900 sm:text-lg">
          Sistema de Inventario
        </h2>
      </div>
    </div>

    <div class="flex shrink-0 items-center gap-3">
      <NuxtLink
        to="/perfil"
        class="flex items-center gap-2 rounded-lg px-2 py-2 text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-700"
        aria-label="Ir a Mi perfil"
      >
        <svg
          aria-hidden="true"
          class="h-5 w-5 shrink-0"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="1.8"
            d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.5 20.1a7.5 7.5 0 0 1 15 0A17.9 17.9 0 0 1 12 21.75a17.9 17.9 0 0 1-7.5-1.65Z"
          />
        </svg>
        <span class="text-sm font-medium sm:hidden">Perfil</span>
        <span class="hidden text-right sm:block">
          <span class="block font-medium text-slate-900">{{ authStore.usuario?.nombre }}</span>
          <span class="block text-sm text-slate-500">{{ authStore.usuario?.rol }}</span>
        </span>
      </NuxtLink>

      <button
        type="button"
        class="rounded-lg bg-green-900 px-3 py-2 text-sm font-medium text-white transition hover:bg-green-700 sm:px-4"
        @click="authStore.logout"
      >
        Cerrar sesión
      </button>
    </div>
  </header>
</template>
