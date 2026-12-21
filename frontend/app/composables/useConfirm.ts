import { reactive } from "vue";

export type ConfirmVariant = "danger" | "warning" | "primary";

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: ConfirmVariant;
}

const state = reactive({
  open: false,
  title: "Confirmar acción",
  message: "",
  confirmText: "Confirmar",
  cancelText: "Cancelar",
  variant: "danger" as ConfirmVariant,
});

let pendingResolve: ((value: boolean) => void) | null = null;

const settle = (value: boolean) => {
  const resolve = pendingResolve;
  pendingResolve = null;
  state.open = false;
  resolve?.(value);
};

export const useConfirm = () => {
  const confirm = (options: ConfirmOptions) => {
    pendingResolve?.(false);

    state.title = options.title ?? "Confirmar acción";
    state.message = options.message;
    state.confirmText = options.confirmText ?? "Confirmar";
    state.cancelText = options.cancelText ?? "Cancelar";
    state.variant = options.variant ?? "danger";
    state.open = true;

    return new Promise<boolean>((resolve) => {
      pendingResolve = resolve;
    });
  };

  return {
    state,
    confirm,
    accept: () => settle(true),
    cancel: () => settle(false),
  };
};
