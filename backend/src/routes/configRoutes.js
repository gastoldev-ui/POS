// backend/src/routes/configRoutes.js
import { Router } from "express";
import {
  leerConfigImpresora,
  guardarConfigImpresora,
} from "../services/configService.js";
import { imprimirTicket } from "../services/printerService.js";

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
    if (typeof config.activo !== "undefined") {
      config.activo = config.activo === true || config.activo === "true";
    }
    if (typeof config.mostrarLogo !== "undefined") {
      config.mostrarLogo =
        config.mostrarLogo === true || config.mostrarLogo === "true";
    }
    if (typeof config.mostrarFechaTicket !== "undefined") {
      config.mostrarFechaTicket =
        config.mostrarFechaTicket === true ||
        config.mostrarFechaTicket === "true";
    }
    if (typeof config.corteAutomatico !== "undefined") {
      config.corteAutomatico =
        config.corteAutomatico === true || config.corteAutomatico === "true";
    }
    if (config.caracteresPorLinea) {
      config.caracteresPorLinea = Number(config.caracteresPorLinea) || 32;
    }
    if (config.lineasAntes !== undefined) {
      config.lineasAntes = Number(config.lineasAntes) || 0;
    }
    if (config.lineasDespues !== undefined) {
      config.lineasDespues = Number(config.lineasDespues) || 2;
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
    const configGuardada = leerConfigImpresora();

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

// ==================== GET /api/config/impresora/estado ====================
router.get("/estado", (req, res) => {
  try {
    const config = leerConfigImpresora();
    const configurada = Boolean(config.interfaz && config.activo);
    res.json({
      success: true,
      configurada,
      activo: config.activo,
      tipo: config.tipo,
      interfaz: config.interfaz,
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
