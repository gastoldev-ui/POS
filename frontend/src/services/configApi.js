// frontend/src/services/configApi.js
import { api, get, post, put } from "../api/client.js";

/**
 * Wrappers para la configuración de la impresora térmica.
 */

export async function configImpresoraGet() {
  const data = await get("/config/impresora");
  if (!data?.success) {
    throw new Error(data?.error || "No se pudo obtener la configuración");
  }
  return data.config;
}

export async function configImpresoraPut(config) {
  const data = await put("/config/impresora", config);
  if (!data?.success) {
    throw new Error(data?.error || "No se pudo guardar la configuración");
  }
  return data.config;
}

export async function configImpresoraProbar() {
  const data = await post("/config/impresora/probar");
  if (!data?.success) {
    throw new Error(data?.error || "No se pudo imprimir el ticket de prueba");
  }
  return data;
}

export async function configImpresoraEstado() {
  const data = await get("/config/impresora/estado");
  if (!data?.success) {
    throw new Error(data?.error || "No se pudo obtener el estado");
  }
  return data;
}
