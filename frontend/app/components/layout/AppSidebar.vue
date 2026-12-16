<script setup lang="ts">
import { navigateTo } from "#app";

const authStore = useAuthStore();

withDefaults(defineProps<{ open?: boolean }>(), {
  open: false,
});

const emit = defineEmits<{ (e: "close"): void }>();

const navigation = computed(() => {
  const items = [
    { label: "Dashboard", to: "/" },
    { label: "Ventas", to: "/ventas" },
    { label: "Caja", to: "/caja" },
    { label: "Productos", to: "/productos" },
    { label: "Entradas", to: "/entradas" },
    { label: "Salidas", to: "/salidas" },
    { label: "Categorías", to: "/categorias" },
    { label: "Proveedores", to: "/proveedores" },
    { label: "Ajustes de inventario", to: "/ajustes-inventario" },
    { label: "Movimientos", to: "/movimientos" },
    { label: "Reportes", to: "/reportes" },
  ];

  if (authStore.isAdmin) {
    items.push({ label: "Usuarios", to: "/usuarios" });
  }

  return items;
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
  <aside class="flex h-full flex-col overflow-y-auto bg-[#064028] text-white">
    <div class="border-b border-white/20 px-6 py-2 pt-3 space-y-1">
      <p class="text-md uppercase tracking-[0.3em] text-white">
        {{ authStore.negocioNombre }}
      </p>
      <p class="mt-1 text-sm text-white/80">Panel administrativo</p>
    </div>

    <nav class="flex-1 space-y-1 px-3 py-3">
      <NuxtLink
        v-for="item in navigation"
        :key="item.to"
        :to="item.to"
        class="flex items-center rounded-xl px-4 py-2 text-sm font-medium leading-snug text-white transition"
        :class="
          isActive(item.to)
            ? 'bg-[#064078] text-white'
            : 'text-slate-300 hover:bg-white/10 hover:text-white'
        "
        @click="navegar(item.to)"
      >
        {{ item.label }}
      </NuxtLink>
    </nav>

    <div class="border-t border-white/10 px-4 py-3 sm:px-6">
      <p class="text-sm text-white">Gestión rápida y ordenada</p>
      <p class="mt-1 text-xs text-white/80">Inventario • ventas • ajustes</p>
    </div>
  </aside>
</template>
