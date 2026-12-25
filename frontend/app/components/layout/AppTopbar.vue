<script setup lang="ts">
const authStore = useAuthStore();

const emit = defineEmits<{
  (e: "toggle-sidebar"): void;
}>();

const iniciales = computed(() => {
  const nombre = authStore.usuario?.nombre?.trim() || "";
  if (!nombre) return "U";
  return nombre
    .split(/\s+/)
    .slice(0, 2)
    .map((parte) => parte.charAt(0).toUpperCase())
    .join("");
});

const rolLabel = computed(() => {
  const rol = authStore.usuario?.rol || "";
  if (rol === "ADMINISTRADOR") return "Administrador";
  if (rol === "VENDEDOR") return "Vendedor";
  return rol;
});
</script>

<template>
  <header
    class="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-md sm:px-6 lg:px-8"
  >
    <div class="flex min-w-0 items-center gap-3">
      <button
        type="button"
        class="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:bg-slate-50 lg:hidden"
        aria-label="Abrir menú"
        @click="emit('toggle-sidebar')"
      >
        <svg
          aria-hidden="true"
          class="h-5 w-5"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          viewBox="0 0 24 24"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M3.75 6.75h16.5M3.75 12h16.5M3.75 17.25h16.5"
          />
        </svg>
      </button>

      <div class="min-w-0">
        <p
          class="truncate text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400"
        >
          Panel de gestión
        </p>
        <h1
          class="truncate text-lg font-bold tracking-tight text-slate-900 sm:text-xl"
        >
          {{ authStore.negocioNombre || "Mi negocio" }}
        </h1>
      </div>
    </div>

    <div class="flex shrink-0 items-center gap-2 sm:gap-3">
      <NuxtLink
        to="/perfil"
        class="flex items-center gap-2.5 rounded-xl px-2 py-1.5 text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600/30"
        aria-label="Ir a Mi perfil"
      >
        <span
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-green-100 text-xs font-bold text-green-700 ring-1 ring-green-200"
          aria-hidden="true"
        >
          {{ iniciales }}
        </span>
        <span class="hidden text-left sm:block">
          <span class="block text-sm font-semibold leading-tight text-slate-900">
            {{ authStore.usuario?.nombre }}
          </span>
          <span class="block text-xs leading-tight text-slate-500">
            {{ rolLabel }}
          </span>
        </span>
      </NuxtLink>

      <button
        type="button"
        class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-600 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
        @click="authStore.logout"
      >
        <svg
          aria-hidden="true"
          class="h-4 w-4"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          viewBox="0 0 24 24"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M15.75 9V5.25A2.25 2.25 0 0 0 13.5 3h-6A2.25 2.25 0 0 0 5.25 5.25v13.5A2.25 2.25 0 0 0 7.5 21h6a2.25 2.25 0 0 0 2.25-2.25V15m3 0 3-3m0 0-3-3m3 3H9"
          />
        </svg>
        <span class="hidden sm:inline">Salir</span>
      </button>
    </div>
  </header>
</template>
