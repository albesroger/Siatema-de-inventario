import { defineStore } from "pinia";

import type { LoginRequest, LoginResponse, Usuario } from "~/types/auth";

const decodificarJwt = (token: string): { exp?: number } | null => {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;

    // Los JWT usan base64url (- y _ en lugar de + y /) y pueden omitir
    // el relleno "=". atob() necesita base64 estándar.
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const relleno = (4 - (base64.length % 4)) % 4;
    const decoded = JSON.parse(atob(base64 + "=".repeat(relleno)));

    return decoded;
  } catch {
    return null;
  }
};

export const useAuthStore = defineStore("auth", () => {
  const token = ref<string | null>(null);

  const usuario = ref<Usuario | null>(null);

  const initialized = ref(false);

  const sessionValid = ref(false);

  let temporizadorExpiracion: ReturnType<typeof setTimeout> | null = null;

  const isAuthenticated = computed(() => !!token.value || sessionValid.value);

  const isAdmin = computed(() => usuario.value?.rol === "ADMINISTRADOR");

  const moneda = computed(() => usuario.value?.negocio?.moneda || "CUP");

  const negocioNombre = computed(() => {
    if (!usuario.value?.negocio) {
      return "Mi negocio";
    }

    return (
      usuario.value.negocio.nombreComercial || usuario.value.negocio.nombre
    );
  });

  const limpiarTemporizador = () => {
    if (temporizadorExpiracion) {
      clearTimeout(temporizadorExpiracion);
      temporizadorExpiracion = null;
    }
  };

  const verificarExpiracion = () => {
    if (!import.meta.client) return;

    limpiarTemporizador();

    const tokenActual = token.value;
    if (!tokenActual) return;

    const decoded = decodificarJwt(tokenActual);
    if (!decoded?.exp) return;

    const ahora = Math.floor(Date.now() / 1000);
    const tiempoRestante = decoded.exp - ahora;

    if (tiempoRestante <= 0) {
      logout();
      return;
    }

    temporizadorExpiracion = setTimeout(() => {
      logout();
    }, tiempoRestante * 1000);
  };

  const establecerSesion = (data: LoginResponse) => {
    token.value = data.token;
    usuario.value = data.usuario;
    sessionValid.value = true;
    initialized.value = true;
    verificarExpiracion();
  };

  const login = async (credentials: LoginRequest) => {
    const { $api } = useNuxtApp();

    const response = await $api<{
      success: boolean;
      data: LoginResponse;
    }>("/auth/login", {
      method: "POST",
      body: credentials,
    });

    establecerSesion(response.data);
  };

  const logout = async () => {
    limpiarTemporizador();

    token.value = null;
    usuario.value = null;
    sessionValid.value = false;

    try {
      const { $api } = useNuxtApp();
      await $api("/auth/logout", { method: "POST" });
    } catch {
      /* sin red o sin sesión activa */
    }

    navigateTo("/login");
  };

  const cargarSesion = async () => {
    if (initialized.value) return;

    if (import.meta.server) {
      initialized.value = true;
      return;
    }

    if (token.value) {
      initialized.value = true;
      verificarExpiracion();
      return;
    }

    try {
      const { $api } = useNuxtApp();
      const response = await $api<{
        success: boolean;
        data: Usuario;
      }>("/auth/me");

      usuario.value = response.data;
      sessionValid.value = true;
    } catch {
      usuario.value = null;
      sessionValid.value = false;
    }

    initialized.value = true;
  };

  return {
    token,
    usuario,
    isAuthenticated,
    isAdmin,
    moneda,
    negocioNombre,
    initialized,
    sessionValid,
    establecerSesion,
    login,
    logout,
    cargarSesion,
    verificarExpiracion,
  };
});
