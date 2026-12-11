<script setup lang="ts">
const authStore = useAuthStore();
const emit = defineEmits<{ (e: "toggle-menu"): void }>();
</script>

<template>
  <header
    class="sticky top-0 z-20 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6"
  >
    <div
      class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <div class="flex items-center gap-3">
        <button
          type="button"
          class="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-lg text-slate-700 transition hover:bg-slate-100 lg:hidden"
          aria-label="Abrir menú"
          @click="emit('toggle-menu')"
        >
          ☰
        </button>

        <div class="min-w-0">
          <p
            class="text-xs font-medium uppercase tracking-[0.2em] text-slate-500 sm:text-sm"
          >
            {{ authStore.negocioNombre }}
          </p>
          <h2 class="text-base font-semibold text-slate-900 sm:text-lg">
            Sistema de Inventario
          </h2>
        </div>
      </div>

      <div class="flex items-center justify-between gap-3 sm:justify-end">
        <div class="min-w-0 text-left sm:text-right">
          <p class="truncate text-sm font-medium text-slate-900">
            {{ authStore.usuario?.nombre }}
          </p>
          <p class="text-xs text-slate-500 sm:text-sm">
            {{ authStore.usuario?.rol }}
          </p>
        </div>

        <NuxtLink
          to="/perfil"
          class="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 sm:px-4 sm:text-sm"
        >
          Mi perfil
        </NuxtLink>

        <button
          class="rounded-lg bg-green-900 px-3 py-2 text-xs font-medium text-slate-100 transition hover:bg-green-700 sm:px-4 sm:text-sm"
          @click="authStore.logout"
        >
          Cerrar sesión
        </button>
      </div>
    </div>
  </header>
</template>
