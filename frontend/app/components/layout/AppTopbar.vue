<script setup lang="ts">
const authStore = useAuthStore();
const emit = defineEmits<{
  (e: "toggle-sidebar"): void;
}>();
</script>

<template>
  <header
    class="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6"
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
      <div class="hidden text-right sm:block">
        <p class="font-medium text-slate-900">{{ authStore.usuario?.nombre }}</p>
        <p class="text-sm text-slate-500">{{ authStore.usuario?.rol }}</p>
      </div>

      <button
        class="rounded-lg bg-green-900 px-3 py-2 text-sm font-medium text-white transition hover:bg-green-700 sm:px-4"
        @click="authStore.logout"
      >
        Cerrar sesión
      </button>
    </div>
  </header>
</template>
