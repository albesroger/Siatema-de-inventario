<script setup lang="ts">
import { provide, ref } from "vue";
import AppSidebar from "~/components/layout/AppSidebar.vue";
import AppTopbar from "~/components/layout/AppTopbar.vue";

const sidebarOpen = ref(false);
const closeSidebar = () => {
  sidebarOpen.value = false;
};
const toggleSidebar = () => {
  sidebarOpen.value = !sidebarOpen.value;
};

provide("sidebar-open", sidebarOpen);
provide("sidebar-close", closeSidebar);
provide("sidebar-toggle", toggleSidebar);
</script>

<template>
  <div class="min-h-screen bg-slate-100">
    <div
      class="grid min-h-screen grid-cols-1 lg:grid-cols-[280px_1fr]"
    >
      <!-- Sidebar en desktop -->
      <div class="hidden lg:block">
        <div class="sticky top-0 h-screen">
          <AppSidebar />
        </div>
      </div>

      <div class="flex min-h-screen flex-col lg:min-h-0">
        <AppTopbar @toggle-sidebar="toggleSidebar" />

      <div class="flex min-h-screen flex-col lg:col-span-1">
        <AppTopbar @toggle-menu="mobileMenuOpen = !mobileMenuOpen" />

        <main class="flex-1 px-3 py-5 sm:px-6 lg:px-8">
          <div class="w-full max-w-full">
            <slot />
          </div>
        </main>
      </div>

      <!-- Sidebar móvil (drawer) -->
      <div
        v-if="sidebarOpen"
        class="fixed inset-0 z-40 lg:hidden"
      >
        <div
          class="absolute inset-0 bg-black/50"
          @click="closeSidebar"
        ></div>
        <div class="absolute top-0 left-0 h-full w-72 max-w-[85vw]">
          <div class="relative h-full">
            <AppSidebar />
            <button
              type="button"
              class="absolute top-4 right-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
              aria-label="Cerrar menú"
              @click="closeSidebar"
            >
              ✕
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
