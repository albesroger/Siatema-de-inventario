<script setup lang="ts">
import { navigateTo } from "#app";

const authStore = useAuthStore();

withDefaults(defineProps<{ open?: boolean }>(), {
  open: false,
});

const emit = defineEmits<{ (e: "close"): void }>();

const navigation = computed(() => {
  const groups = [
    {
      label: "General",
      items: [
        {
          label: "Dashboard",
          to: "/",
          icon: "M2.25 12 11.2 3.04a1.13 1.13 0 0 1 1.6 0L21.75 12M4.5 9.75v10.13c0 .62.5 1.12 1.13 1.12h3.37v-4.88c0-.62.5-1.12 1.13-1.12h2.25c.62 0 1.13.5 1.13 1.12V21h4.13c.62 0 1.12-.5 1.12-1.12V9.75",
        },
      ],
    },
    {
      label: "Operación",
      items: [
        {
          label: "Ventas",
          to: "/ventas",
          icon: "M15.75 10.5V6a3.75 3.75 0 1 0-7.5 0v4.5m11.36-1.99 1.26 12c.07.66-.45 1.24-1.12 1.24H4.25a1.12 1.12 0 0 1-1.12-1.24l1.26-12A1.13 1.13 0 0 1 5.51 7.5h12.98c.57 0 1.06.44 1.12 1.01ZM8.63 10.5a.38.38 0 1 1-.76 0 .38.38 0 0 1 .76 0Zm7.5 0a.38.38 0 1 1-.76 0 .38.38 0 0 1 .76 0Z",
        },
        {
          label: "Caja",
          to: "/caja",
          icon: "M3.75 7.5h16.5v9H3.75zM12 14.25a2.25 2.25 0 1 0 0-4.5 2.25 2.25 0 0 0 0 4.5ZM6.75 12h.01v.01H6.75V12Zm10.5 0h.01v.01h-.01V12Z",
        },
        {
          label: "Movimientos",
          to: "/movimientos",
          icon: "M7.5 7.5h9m0 0-3-3m3 3-3 3m1.5 9h-9m0 0 3 3m-3-3 3-3",
        },
      ],
    },
    {
      label: "Inventario",
      items: [
        {
          label: "Productos",
          to: "/productos",
          icon: "m21 7.5-9-5.25L3 7.5m18 0-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9",
        },
        {
          label: "Entradas",
          to: "/entradas",
          icon: "M12 3v12m0 0 4-4m-4 4-4-4M4.5 19.5h15",
        },
        {
          label: "Salidas",
          to: "/salidas",
          icon: "M12 15V3m0 0 4 4m-4-4-4 4M4.5 19.5h15",
        },
        {
          label: "Ajustes de inventario",
          to: "/ajustes-inventario",
          icon: "M4 6h9m4 0h3M4 12h2m4 0h10M4 18h9m4 0h3M15 4v4M8 10v4M15 16v4",
        },
      ],
    },
    {
      label: "Catálogo",
      items: [
        {
          label: "Categorías",
          to: "/categorias",
          icon: "M9.57 3H5.25A2.25 2.25 0 0 0 3 5.25v4.32c0 .6.24 1.17.66 1.59l9.58 9.58c.7.7 1.78.87 2.6.33a18.1 18.1 0 0 0 5.23-5.23c.54-.82.37-1.9-.33-2.6L11.16 3.66A2.25 2.25 0 0 0 9.57 3ZM6.75 6.75h.01v.01H6.75V6.75Z",
        },
        {
          label: "Proveedores",
          to: "/proveedores",
          icon: "M8.25 18.75a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m3 0h6m-9 0H3.38a1.13 1.13 0 0 1-1.13-1.13V14.25m17.25 4.5a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m3 0h1.13c.62 0 1.13-.5 1.09-1.12a17.9 17.9 0 0 0-3.22-9.2 2.06 2.06 0 0 0-1.58-.86H14.25M16.5 18.75h-2.25m0-11.18v-.96c0-.57-.42-1.05-.99-1.1a48.55 48.55 0 0 0-10.02 0 1.1 1.1 0 0 0-.99 1.1v7.64m12-6.68v6.68m0 4.5v-4.5m0 0h-12",
        },
      ],
    },
  ];

  if (authStore.isAdmin) {
    groups.push({
      label: "Administración",
      items: [
        {
          label: "Usuarios",
          to: "/usuarios",
          icon: "M15 19.13a9.38 9.38 0 0 0 2.63.37 9.34 9.34 0 0 0 4.12-.95 4.13 4.13 0 0 0-7.53-2.5M15 19.13v-.01c0-1.11-.29-2.16-.79-3.07M15 19.13v.1A12.32 12.32 0 0 1 8.62 21c-2.33 0-4.51-.65-6.37-1.77l-.01-.11a6.38 6.38 0 0 1 11.96-3.07M12 6.38a3.38 3.38 0 1 1-6.75 0 3.38 3.38 0 0 1 6.75 0Zm8.25 2.25a2.63 2.63 0 1 1-5.25 0 2.63 2.63 0 0 1 5.25 0Z",
        },
      ],
    });
  }

  return groups;
});

const route = useRoute();

const navegar = (to: string) => {
  emit("close");
  navigateTo(to);
};

const isActive = (to: string) => {
  if (to === "/") {
    return route.path === "/";
  }

  return route.path === to || route.path.startsWith(`${to}/`);
};
</script>

<template>
  <aside
    class="relative flex h-full flex-col overflow-y-auto bg-[#0B1B17] text-white"
  >
    <div
      class="pointer-events-none absolute inset-x-0 top-0 h-64 bg-[radial-gradient(circle_at_top_left,rgba(61,139,115,0.24),transparent_65%)]"
    ></div>

    <div class="relative px-5 pb-5 pt-6">
      <img src="/QADVA_white.png" class="h-8 w-auto" alt="QADVA" />
      <div class="mt-3 flex items-center gap-2">
        <span class="h-1.5 w-1.5 rounded-full bg-green-400"></span>
        <p
          class="text-[10px] font-bold uppercase tracking-[0.2em] text-white/45"
        >
          Panel de inventario
        </p>
      </div>
    </div>

    <nav class="relative flex-1 space-y-6 px-3 py-4">
      <div v-for="group in navigation" :key="group.label">
        <p
          class="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-white/30"
        >
          {{ group.label }}
        </p>
        <div class="space-y-1">
          <NuxtLink
            v-for="item in group.items"
            :key="item.to"
            :to="item.to"
            class="group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold leading-snug transition-colors"
            :class="
              isActive(item.to)
                ? 'bg-white/[0.09] text-white'
                : 'text-[#A9BDB5] hover:bg-white/[0.05] hover:text-white'
            "
            @click="navegar(item.to)"
          >
            <span
              v-if="isActive(item.to)"
              class="absolute inset-y-2 left-0 w-[3px] rounded-full bg-green-400"
            ></span>
            <svg
              aria-hidden="true"
              class="h-[18px] w-[18px] shrink-0 transition-colors"
              :class="
                isActive(item.to)
                  ? 'text-green-300'
                  : 'text-white/35 group-hover:text-white/70'
              "
              fill="none"
              stroke="currentColor"
              stroke-width="1.7"
              viewBox="0 0 24 24"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                :d="item.icon"
              />
            </svg>
            <span class="truncate">{{ item.label }}</span>
          </NuxtLink>
        </div>
      </div>
    </nav>

    <div class="relative p-3">
      <div
        class="rounded-2xl border border-white/[0.08] bg-white/[0.04] px-3.5 py-3"
      >
        <p class="truncate text-xs font-semibold text-white/90">
          {{ authStore.negocioNombre || "Mi negocio" }}
        </p>
        <p class="mt-1 text-[11px] leading-relaxed text-white/45">
          Inventario · Ventas · Caja
        </p>
      </div>
    </div>
  </aside>
</template>
