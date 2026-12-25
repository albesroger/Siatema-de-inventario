<script setup lang="ts">
import { useConfirm } from "~/composables/useConfirm";

const { state, accept, cancel } = useConfirm();
const cancelButton = ref<HTMLButtonElement | null>(null);

let previousActiveElement: HTMLElement | null = null;

const iconWrapClass = computed(() => {
  if (state.variant === "warning") {
    return "bg-amber-50 text-amber-600 ring-1 ring-amber-100";
  }
  if (state.variant === "primary") {
    return "bg-green-50 text-green-700 ring-1 ring-green-100";
  }
  return "bg-red-50 text-red-600 ring-1 ring-red-100";
});

const confirmButtonClass = computed(() => {
  if (state.variant === "warning") {
    return "bg-amber-500 text-white hover:bg-amber-600 focus:ring-amber-200";
  }
  if (state.variant === "primary") {
    return "bg-green-600 text-white hover:bg-green-700 focus:ring-green-200";
  }
  return "bg-red-600 text-white hover:bg-red-700 focus:ring-red-200";
});

const handleKeydown = (event: KeyboardEvent) => {
  if (!state.open) return;

  if (event.key === "Escape") {
    event.preventDefault();
    cancel();
  }
};

watch(
  () => state.open,
  async (open) => {
    if (typeof document === "undefined") return;

    if (open) {
      previousActiveElement = document.activeElement as HTMLElement | null;
      await nextTick();
      cancelButton.value?.focus();
    } else {
      previousActiveElement?.focus();
      previousActiveElement = null;
    }
  },
);

onMounted(() => {
  window.addEventListener("keydown", handleKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener("keydown", handleKeydown);
});
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="opacity-0 scale-95"
      enter-to-class="opacity-100 scale-100"
      leave-active-class="transition duration-100 ease-in"
      leave-from-class="opacity-100 scale-100"
      leave-to-class="opacity-0 scale-95"
    >
      <div
        v-if="state.open"
        class="fixed inset-0 z-[60] flex items-center justify-center p-4"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        aria-describedby="confirm-modal-message"
      >
        <div
          class="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
          @click="cancel"
        ></div>

        <div
          class="relative w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-float ring-1 ring-slate-900/10"
        >
          <div class="flex gap-4 p-5 sm:p-6">
            <div
              :class="[
                'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
                iconWrapClass,
              ]"
            >
              <svg
                aria-hidden="true"
                class="h-6 w-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M12 9v3.75m0 3.75h.008v.008H12v-.008ZM10.29 3.86 2.82 17a2.25 2.25 0 0 0 1.95 3.37h14.46a2.25 2.25 0 0 0 1.95-3.37L13.71 3.86a2.25 2.25 0 0 0-3.42 0Z"
                />
              </svg>
            </div>

            <div class="min-w-0 flex-1">
              <h3
                id="confirm-modal-title"
                class="text-lg font-semibold text-slate-900"
              >
                {{ state.title }}
              </h3>
              <p
                id="confirm-modal-message"
                class="mt-1.5 text-sm leading-relaxed text-slate-600"
              >
                {{ state.message }}
              </p>
            </div>
          </div>

          <div
            class="flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50 px-5 py-4 sm:flex-row sm:justify-end sm:px-6"
          >
            <button
              ref="cancelButton"
              type="button"
              class="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-300 sm:w-auto"
              @click="cancel"
            >
              {{ state.cancelText }}
            </button>
            <button
              type="button"
              :class="[
                'w-full rounded-xl px-4 py-2.5 text-sm font-semibold shadow-sm transition focus:outline-none focus:ring-2 sm:w-auto',
                confirmButtonClass,
              ]"
              @click="accept"
            >
              {{ state.confirmText }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
