// frontend/src/services/configApi.js
import { api } from "../api/client.js";

/**
 * Wrappers para la configuración de la impresora térmica.
 */

export async function configImpresoraGet() {
  const data = await api.get("/config/impresora");
  if (!data?.success) {
    throw new Error(data?.error || "No se pudo obtener la configuración");
  }
  return data.config;
}

export async function configImpresoraPut(config) {
  const data = await api.put("/config/impresora", config);
  if (!data?.success) {
    throw new Error(data?.error || "No se pudo guardar la configuración");
  }
  return data.config;
}

export async function configImpresoraProbar(config) {
  const data = await api.post("/config/impresora/probar", config || {});
  if (!data?.success) {
    throw new Error(data?.error || "No se pudo imprimir el ticket de prueba");
  }
  return data;
}

export async function configImpresoraCalibrar(config) {
  const data = await api.post("/config/impresora/calibrar", config || {});
  if (!data?.success) {
    throw new Error(data?.error || "No se pudo detectar el ancho del papel");
  }
  return data;
}

export async function configImpresoraEstado() {
  const data = await api.get("/config/impresora/estado");
  if (!data?.success) {
    throw new Error(data?.error || "No se pudo obtener el estado");
  }
  return data;
}
