<script setup lang="ts">
definePageMeta({
  middleware: "auth",
});

import type { ApiResponse } from "~/types/producto";
import type { EstadoUsuario, RolUsuario, UsuarioAdmin } from "~/types/usuario";

const authStore = useAuthStore();
const { $api } = useNuxtApp();

const form = reactive({
  nombre: "",
  username: "",
  password: "",
  rol: "VENDEDOR" as RolUsuario,
  estado: "ACTIVO" as EstadoUsuario,
});

const editingId = ref<string | null>(null);
const formMessage = ref("");
const showModal = ref(false);

const esMiUsuario = computed(
  () => editingId.value !== null && editingId.value === authStore.usuario?.id,
);

const loadUsuarios = async () => {
  const response = await $api<ApiResponse<UsuarioAdmin[]>>("/usuarios");
  return response.data;
};

const {
  data: usuariosData,
  pending: usuariosPending,
  refresh: refreshUsuarios,
} = await useAsyncData("usuarios", loadUsuarios);

const usuarios = computed(() => usuariosData.value ?? []);

onMounted(() => {
  // La página es solo para administradores; el backend también lo valida.
  if (!authStore.isAdmin) {
    navigateTo("/");
  }
});

const fecha = (valor: string | null) =>
  valor
    ? new Date(valor).toLocaleDateString("es-ES", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
    : "Nunca";

const resetForm = () => {
  form.nombre = "";
  form.username = "";
  form.password = "";
  form.rol = "VENDEDOR";
  form.estado = "ACTIVO";
  editingId.value = null;
  formMessage.value = "";
};

const closeModal = () => {
  showModal.value = false;
  resetForm();
};

const openNew = () => {
  resetForm();
  showModal.value = true;
};

const openEdit = (usuario: UsuarioAdmin) => {
  resetForm();
  editingId.value = usuario.id;
  form.nombre = usuario.nombre;
  form.username = usuario.username;
  form.rol = usuario.rol;
  form.estado = usuario.estado;
  showModal.value = true;
};

const validar = () => {
  if (form.nombre.trim().length < 2) {
    formMessage.value = "El nombre debe tener al menos 2 caracteres.";
    return false;
  }

  if (form.username.trim().length < 3) {
    formMessage.value = "El username debe tener al menos 3 caracteres.";
    return false;
  }

  if (!/^[a-zA-Z0-9._-]+$/.test(form.username.trim())) {
    formMessage.value =
      "El username solo puede contener letras, números, puntos, guiones y guiones bajos.";
    return false;
  }

  if (!editingId.value && form.password.length < 10) {
    formMessage.value = "La contraseña debe tener al menos 10 caracteres.";
    return false;
  }

  if (form.password && form.password.length < 10) {
    formMessage.value =
      "La contraseña nueva debe tener al menos 10 caracteres.";
    return false;
  }

  return true;
};

const submitUsuario = async () => {
  formMessage.value = "";

  if (!validar()) {
    return;
  }

  const payload: Record<string, string> = {
    nombre: form.nombre.trim(),
    username: form.username.trim(),
    rol: form.rol,
    estado: form.estado,
  };

  if (form.password) {
    payload.password = form.password;
  }

  try {
    if (editingId.value) {
      await $api(`/usuarios/${editingId.value}`, {
        method: "PUT",
        body: payload,
      });
    } else {
      await $api("/usuarios", {
        method: "POST",
        body: payload,
      });
    }

    await refreshUsuarios();
    closeModal();
  } catch (error: any) {
    formMessage.value =
      error?.data?.message || error?.message || "No se pudo guardar el usuario";
  }
};

const totalAdministradores = computed(
  () =>
    usuarios.value.filter((usuario) => usuario.rol === "ADMINISTRADOR").length,
);

const totalVendedores = computed(
  () => usuarios.value.filter((usuario) => usuario.rol === "VENDEDOR").length,
);
</script>

<template>
  <section class="space-y-4">
    <button type="button" class="btn-primary" @click="openNew">
      Agregar usuario
    </button>

    <div class="grid gap-3 sm:gap-4 md:grid-cols-2">
      <div
        class="flex min-w-0 items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white px-3 py-2 shadow-card ring-1 ring-slate-900/5"
      >
        <p
          class="min-w-0 truncate text-[12px] font-bold uppercase tracking-[0.1em] text-slate-500"
        >
          Administradores:
        </p>
        <p
          class="shrink-0 text-xl font-extrabold tracking-tight text-slate-900 tabular-nums"
        >
          {{ totalAdministradores }}
        </p>
      </div>

      <div
        class="flex min-w-0 items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white px-3 py-2 shadow-card ring-1 ring-slate-900/5"
      >
        <p
          class="min-w-0 truncate text-[12px] font-bold uppercase tracking-[0.1em] text-slate-500"
        >
          Vendedores:
        </p>
        <p
          class="shrink-0 text-xl font-extrabold tracking-tight text-slate-900 tabular-nums"
        >
          {{ totalVendedores }}
        </p>
      </div>
    </div>

    <div
      class="rounded-2xl bg-white px-4 py-3 shadow-card ring-1 ring-slate-900/5"
    >
      <div
        class="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between"
      >
        <div>
          <h2 class="text-lg font-bold tracking-tight text-slate-900">
            Usuarios del sistema
          </h2>
          <p class="mt-1 text-sm text-slate-500">
            Los vendedores pueden abrir la caja y registrar ventas; solo un
            administrador puede cerrar la caja y gestionar usuarios.
          </p>
        </div>

        <div class="text-sm text-slate-500">
          {{
            usuariosPending
              ? "Cargando usuarios..."
              : `${usuarios.length} registros`
          }}
        </div>
      </div>

      <div class="mt-6 overflow-x-auto rounded-xl border border-slate-200">
        <table class="min-w-full divide-y divide-slate-200">
          <thead class="bg-slate-50/80">
            <tr>
              <th
                class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Nombre
              </th>
              <th
                class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Username
              </th>
              <th
                class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Rol
              </th>
              <th
                class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Estado
              </th>
              <th
                class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Último acceso
              </th>
              <th class="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 bg-white">
            <tr
              v-for="usuario in usuarios"
              :key="usuario.id"
              class="hover:bg-slate-50"
            >
              <td class="px-4 py-3 text-sm font-medium text-slate-800">
                {{ usuario.nombre }}
                <span
                  v-if="usuario.id === authStore.usuario?.id"
                  class="ml-2 rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-700"
                >
                  Tú
                </span>
              </td>
              <td class="px-4 py-3 text-sm text-slate-600">
                {{ usuario.username }}
              </td>
              <td class="px-4 py-3 text-sm text-slate-600">
                {{
                  usuario.rol === "ADMINISTRADOR" ? "Administrador" : "Vendedor"
                }}
              </td>
              <td class="px-4 py-3 text-sm">
                <span
                  class="rounded-full px-2 py-0.5 text-xs font-semibold"
                  :class="
                    usuario.estado === 'ACTIVO'
                      ? 'bg-green-100 text-green-800'
                      : 'bg-slate-100 text-slate-600'
                  "
                >
                  {{ usuario.estado === "ACTIVO" ? "Activo" : "Inactivo" }}
                </span>
              </td>
              <td class="px-4 py-3 text-sm text-slate-600">
                {{ fecha(usuario.ultimoAccesoAt) }}
              </td>
              <td class="px-4 py-3 text-right">
                <button
                  class="rounded-lg border border-green-200 bg-white px-3 py-1.5 text-xs font-semibold text-green-700 transition hover:bg-green-50"
                  @click="openEdit(usuario)"
                >
                  Editar
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Modal (teleport) -->
    <teleport to="body">
      <div
        v-if="showModal"
        class="fixed inset-0 z-50 flex items-center justify-center"
      >
        <div
          class="absolute inset-0 bg-slate-950/50 backdrop-blur-sm"
          @click="closeModal"
        ></div>

        <div
          class="relative w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl"
        >
          <div class="flex items-center justify-between">
            <h3
              class="text-2xl font-extrabold tracking-tight tabular-nums text-slate-900"
            >
              {{ editingId ? "Editar usuario" : "Nuevo usuario" }}
            </h3>
            <button type="button" class="btn-close" @click="closeModal">
              ✕
            </button>
          </div>

          <form class="mt-4" @submit.prevent="submitUsuario">
            <div class="space-y-4">
              <div>
                <label class="mb-1.5 block text-sm font-medium text-slate-700"
                  >Nombre *</label
                >
                <input
                  v-model="form.nombre"
                  type="text"
                  class="w-full rounded-xl border border-slate-300 px-2 py-2 outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100"
                />
              </div>

              <div>
                <label class="mb-1.5 block text-sm font-medium text-slate-700"
                  >Username *</label
                >
                <input
                  v-model="form.username"
                  type="text"
                  autocomplete="off"
                  class="w-full rounded-xl border border-slate-300 px-2 py-2 outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100"
                />
              </div>

              <div>
                <label class="mb-1.5 block text-sm font-medium text-slate-700">
                  {{
                    editingId
                      ? "Contraseña nueva (dejar vacío para no cambiarla)"
                      : "Contraseña *"
                  }}
                </label>
                <input
                  v-model="form.password"
                  type="password"
                  autocomplete="new-password"
                  :disabled="esMiUsuario"
                  class="w-full rounded-xl border border-slate-300 px-2 py-2 outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100 disabled:bg-slate-100 disabled:text-slate-400"
                />
                <p class="mt-1 text-xs text-slate-500">
                  <template v-if="esMiUsuario">
                    Para cambiar tu propia contraseña usa la sección Mi perfil.
                  </template>
                  <template v-else>
                    Mínimo 10 caracteres. Al cambiarla se cierran las otras
                    sesiones de este usuario.
                  </template>
                </p>
              </div>

              <div class="grid gap-4 md:grid-cols-2">
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-slate-700"
                    >Rol</label
                  >
                  <select
                    v-model="form.rol"
                    class="w-full rounded-xl border border-slate-300 px-2 py-2 outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100"
                  >
                    <option value="VENDEDOR">Vendedor</option>
                    <option value="ADMINISTRADOR">Administrador</option>
                  </select>
                </div>

                <div>
                  <label class="mb-1.5 block text-sm font-medium text-slate-700"
                    >Estado</label
                  >
                  <select
                    v-model="form.estado"
                    class="w-full rounded-xl border border-slate-300 px-2 py-2 outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100"
                  >
                    <option value="ACTIVO">Activo</option>
                    <option value="INACTIVO">Inactivo</option>
                  </select>
                </div>
              </div>

              <div
                v-if="formMessage"
                class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
              >
                {{ formMessage }}
              </div>

              <div class="flex gap-2 pt-4">
                <button type="submit" class="btn-primary">
                  {{ editingId ? "Actualizar" : "Guardar" }}
                </button>
                <button type="button" class="btn-secondary" @click="closeModal">
                  Cancelar
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </teleport>
  </section>
</template>
