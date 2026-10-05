<script setup lang="ts">
definePageMeta({
  middleware: "auth",
});
</script>

<template>
  <section class="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-8">
    <p class="text-sm uppercase tracking-[0.3em] text-slate-400">Módulo</p>
    <h1 class="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">Inventario</h1>
    <p class="mt-3 text-sm text-slate-600 sm:text-base">Aquí mostraremos movimientos, entradas, salidas y ajustes.</p>
  </section>
</template>