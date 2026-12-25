<script setup lang="ts">
defineProps<{
  title: string;
  subtitle?: string;
}>();
</script>

<template>
  <header
    class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
  >
    <div class="min-w-0">
      <h2
        class="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[1.7rem]"
      >
        {{ title }}
      </h2>
      <p v-if="subtitle" class="mt-1 max-w-2xl text-sm text-slate-500">
        {{ subtitle }}
      </p>
    </div>
    <div
      v-if="$slots.default"
      class="flex flex-wrap items-center gap-2 sm:justify-end"
    >
      <slot />
    </div>
  </header>
</template>
