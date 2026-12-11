<script setup lang="ts">
import AppSidebar from "~/components/layout/AppSidebar.vue";
import AppTopbar from "~/components/layout/AppTopbar.vue";

const route = useRoute();
const mobileMenuOpen = ref(false);

watch(
  () => route.path,
  () => {
    mobileMenuOpen.value = false;
  },
);
</script>

<template>
  <div class="min-h-screen overflow-x-hidden bg-slate-100">
    <div class="relative min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
      <div
        v-if="mobileMenuOpen"
        class="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
        @click="mobileMenuOpen = false"
      />

      <AppSidebar
        :open="mobileMenuOpen"
        class="lg:col-span-1"
        @close="mobileMenuOpen = false"
      />

      <div class="flex min-h-screen flex-col lg:col-span-1">
        <AppTopbar @toggle-menu="mobileMenuOpen = !mobileMenuOpen" />

        <main class="flex-1 px-3 py-5 sm:px-6 lg:px-8">
          <div class="w-full max-w-full">
            <slot />
          </div>
        </main>
      </div>
    </div>
  </div>
</template>
