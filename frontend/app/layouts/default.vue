<script setup lang="ts">
import { onUnmounted, provide, ref, watch } from "vue";
import AppSidebar from "~/components/layout/AppSidebar.vue";
import AppTopbar from "~/components/layout/AppTopbar.vue";

const sidebarOpen = ref(false);
const closeSidebar = () => {
  sidebarOpen.value = false;
};
const toggleSidebar = () => {
  sidebarOpen.value = !sidebarOpen.value;
};

// Sin scroll en la parte de atrás mientras el drawer móvil está abierto.
// (Los modales se bloquean con la regla :has() de assets/css/main.css.)
watch(sidebarOpen, (open) => {
  if (!import.meta.client) return;
  document.documentElement.style.overflow = open ? "hidden" : "";
});

onUnmounted(() => {
  if (import.meta.client) {
    document.documentElement.style.overflow = "";
  }
});

provide("sidebar-open", sidebarOpen);
provide("sidebar-close", closeSidebar);
provide("sidebar-toggle", toggleSidebar);
</script>

<template>
  <div class="min-h-screen bg-[#F4F6F5]">
    <div class="grid min-h-screen grid-cols-1 lg:grid-cols-[256px_minmax(0,1fr)]">
      <!-- Sidebar en desktop -->
      <div class="hidden lg:block">
        <div class="sticky top-0 h-screen">
          <AppSidebar />
        </div>
      </div>

      <div class="flex min-h-screen min-w-0 flex-col">
        <AppTopbar @toggle-sidebar="toggleSidebar" />

        <main class="flex-1 px-4 py-5 sm:px-6 lg:px-4 lg:py-3">
          <div class="mx-auto w-full max-w-[1500px]">
            <slot />
          </div>
        </main>
      </div>

      <!-- Sidebar móvil (drawer) -->
      <Transition
        enter-active-class="transition-opacity duration-200"
        enter-from-class="opacity-0"
        enter-to-class="opacity-100"
        leave-active-class="transition-opacity duration-150"
        leave-from-class="opacity-100"
        leave-to-class="opacity-0"
      >
        <div
          v-if="sidebarOpen"
          class="fixed inset-0 z-40 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menú de navegación"
        >
          <div
            class="absolute inset-0 bg-slate-950/50 backdrop-blur-sm"
            @click="closeSidebar"
          ></div>
          <div class="absolute left-0 top-0 h-full w-72 max-w-[85vw] shadow-float">
            <div class="relative h-full">
              <AppSidebar />
              <button
                type="button"
                class="absolute right-3 top-4 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white transition hover:bg-white/20"
                aria-label="Cerrar menú"
                @click="closeSidebar"
              >
                <svg
                  aria-hidden="true"
                  class="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  viewBox="0 0 24 24"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M6 18 18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </div>
  </div>
</template>
