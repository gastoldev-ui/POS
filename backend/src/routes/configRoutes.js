// backend/src/routes/configRoutes.js
import { Router } from "express";
import {
  leerConfigImpresora,
  guardarConfigImpresora,
} from "../services/configService.js";
import { imprimirTicket, calibrarImpresora } from "../services/printerService.js";

const router = Router();

// ==================== GET /api/config/impresora ====================
router.get("/", (req, res) => {
  try {
    const config = leerConfigImpresora();
    res.json({ success: true, config });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// ==================== PUT /api/config/impresora ====================
router.put("/", (req, res) => {
  try {
    const config = req.body || {};

    // Booleanos
    const booleanos = [
      "activo",
      "mostrarLogo",
      "mostrarFechaTicket",
      "corteAutomatico",
      "mostrarNumeroTicket",
      "mostrarPrecioUnitario",
      "mostrarSubtotalItem",
      "mostrarPagos",
      "mostrarVuelto",
      "totalNegrita",
      "ajustarFuenteAuto",
    ];
    for (const campo of booleanos) {
      if (typeof config[campo] !== "undefined") {
        config[campo] = config[campo] === true || config[campo] === "true";
      }
    }

    // Numéricos
    if (config.caracteresPorLinea !== undefined) {
      config.caracteresPorLinea = Math.min(
        80,
        Math.max(8, Number(config.caracteresPorLinea) || 32),
      );
    }
    if (config.lineasAntes !== undefined) {
      config.lineasAntes = Number(config.lineasAntes) || 0;
    }
    if (config.lineasDespues !== undefined) {
      config.lineasDespues = Number(config.lineasDespues) || 0;
    }
    if (config.copias !== undefined) {
      config.copias = Math.min(10, Math.max(1, Number(config.copias) || 1));
    }
    if (config.tamanoFuente !== undefined) {
      config.tamanoFuente = Math.min(
        20,
        Math.max(5, Number(config.tamanoFuente) || 9),
      );
    }

    const guardada = guardarConfigImpresora(config);
    res.json({ success: true, config: guardada });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// ==================== POST /api/config/impresora/probar ====================
router.post("/probar", async (req, res) => {
  try {
    // Usa los valores actuales del formulario si vienen; si no, los guardados.
    const configGuardada = { ...leerConfigImpresora(), ...(req.body || {}) };

    const ticketPrueba = {
      id: "T-00000",
      fecha: new Date().toISOString(),
      items: [
        { nombre: "Producto de prueba 1", cantidad: 1, precioUnitario: 1000, subtotal: 1000 },
        { nombre: "Producto de prueba 2 con nombre largo para ver el ajuste de ancho", cantidad: 2, precioUnitario: 500, subtotal: 1000 },
      ],
      total: 2000,
      pagos: [{ metodo: "Efectivo", monto: 2000 }],
      metodoPago: "Efectivo",
      totalPagado: 2000,
      vuelto: 0,
    };

    const resultado = await imprimirTicket(ticketPrueba, configGuardada);
    if (resultado.success) {
      res.json({ success: true, mensaje: "Ticket de prueba enviado a la impresora" });
    } else {
      res.status(500).json({ success: false, error: resultado.error || "Error al imprimir" });
    }
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// ==================== POST /api/config/impresora/calibrar ====================
// Detecta cuántos caracteres entran en el ancho del papel para la fuente y
// tamaño indicados, sin imprimir. Acepta overrides por body.
router.post("/calibrar", async (req, res) => {
  try {
    const config = { ...leerConfigImpresora(), ...(req.body || {}) };
    const resultado = await calibrarImpresora(config);
    if (resultado.success) {
      res.json({ success: true, ...resultado });
    } else {
      res
        .status(500)
        .json({ success: false, error: resultado.error || "Error al calibrar" });
    }
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// ==================== GET /api/config/impresora/estado ====================
router.get("/estado", (req, res) => {
  try {
    const config = leerConfigImpresora();
    const metodo = config.metodo || "directo";
    const configurada = Boolean(
      config.activo &&
        (metodo === "windows"
          ? config.impresoraWindows
          : metodo === "auto"
            ? config.interfaz || config.impresoraWindows
            : config.interfaz),
    );
    res.json({
      success: true,
      configurada,
      activo: config.activo,
      tipo: config.tipo,
      metodo,
      interfaz: config.interfaz,
      impresoraWindows: config.impresoraWindows,
      anchoPapel: config.anchoPapel,
      mensaje: configurada
        ? "Impresora configurada"
        : "Impresora no configurada",
    });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

export default router;
