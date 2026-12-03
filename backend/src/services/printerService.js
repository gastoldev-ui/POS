// backend/src/services/printerService.js
import { printer as ThermalPrinter, types as PrinterTypes } from 'node-thermal-printer';
import { leerConfigImpresora } from './configService.js';

/**
 * Normaliza los pagos de un ticket a un array [{metodo, monto}].
 * Soporta el contrato nuevo (pagos[]) y el viejo (metodoPago + total).
 */
function normalizarPagos(ticketData) {
  if (Array.isArray(ticketData.pagos) && ticketData.pagos.length > 0) {
    return ticketData.pagos.map((p) => ({
      metodo: String(p.metodo || 'Efectivo'),
      monto: Number(p.monto) || 0,
    }));
  }
  return [
    {
      metodo: ticketData.metodoPago || 'Efectivo',
      monto: Number(ticketData.total) || 0,
    },
  ];
}

/**
 * Envuelve un texto largo en varias líneas respetando el máximo de
 * caracteres por línea (útil para papel de 58 mm vs 80 mm).
 */
function envolverTexto(texto, maxChars) {
  if (!texto) return [];
  const str = String(texto);
  if (str.length <= maxChars) return [str];
  const lineas = [];
  let restante = str;
  while (restante.length > maxChars) {
    // Cortar en el último espacio antes del límite para no partir palabras
    let corte = maxChars;
    const espacio = restante.lastIndexOf(' ', maxChars);
    if (espacio > 0) {
      corte = espacio;
    }
    lineas.push(restante.slice(0, corte));
    restante = restante.slice(corte).trimStart();
  }
  if (restante) lineas.push(restante);
  return lineas;
}

/**
 * Genera e imprime un ticket usando ESC/POS.
 * @param {Object} ticketData - Datos del ticket (items, total, etc.)
 * @param {Object} [config] - Configuración de la impresora. Si no se pasa,
 *                            se lee del archivo de configuración.
 * @returns {Promise<{success: boolean, skipped?: boolean, error?: string}>}
 */
export async function imprimirTicket(ticketData, config = null) {
  try {
    // ── Configuración ───────────────────────────────────────────────
    const cfg = config || leerConfigImpresora();

    if (!cfg.activo) {
      return {
        success: true,
        skipped: true,
        error: 'Impresora deshabilitada desde la configuración',
      };
    }

    // ── Guard de desarrollo ─────────────────────────────────────────
    // Si no hay interfaz seteada (ni en config ni en variable de entorno),
    // no intentamos instanciar el driver.
    const interfaz = cfg.interfaz || process.env.PRINTER_INTERFACE;
    if (!interfaz) {
      console.log(
        '🖨️  [printer] Interfaz no seteada → skip impresión (modo dev)',
      );
      return {
        success: true,
        skipped: true,
        error: 'Impresora no configurada (modo dev)',
      };
    }

    const maxChars = Number(cfg.caracteresPorLinea) || 32;

    // La construcción va DENTRO del try para que un fallo del driver
    // no tire abajo el proceso del backend (evita el 502).
    const printer = new ThermalPrinter({
      type: cfg.tipo === 'STAR' ? PrinterTypes.STAR : PrinterTypes.EPSON,
      interface: interfaz,
      characterSet: cfg.juegoCaracteres || 'PC850_MULTILINGUAL',
      removeSpecialCharacters: false,
      lineCharacter: '-',
    });

    const isConnected = await printer.isPrinterConnected();
    if (!isConnected) {
      return { success: false, error: 'Impresora no conectada' };
    }

    // Líneas en blanco antes del contenido
    for (let i = 0; i < Number(cfg.lineasAntes) || 0; i++) {
      printer.newLine();
    }

    // --- Encabezado ---
    printer.alignCenter();

    if (cfg.mostrarLogo && cfg.logoBase64) {
      try {
        const imgBuffer = Buffer.from(cfg.logoBase64, 'base64');
        printer.printImage(imgBuffer);
      } catch (e) {
        // Si falla la impresión de imagen (driver no soporta, base64 inválida, etc.),
        // se cae al nombre del comercio.
        printer.bold(true);
        printer.println(cfg.nombreComercio || 'DULCE REINO');
      }
    } else {
      printer.bold(true);
      printer.println(cfg.nombreComercio || 'DULCE REINO');
    }

    printer.bold(false);
    if (cfg.subtitulo) {
      printer.println(cfg.subtitulo);
    }

    if (cfg.mostrarFechaTicket && ticketData.fecha) {
      printer.println(
        new Date(ticketData.fecha).toLocaleString('es-AR')
      );
    }

    printer.drawLine();

    // --- Nro. de ticket ---
    printer.alignLeft();
    if (ticketData.id) {
      printer.println(`Ticket #: ${ticketData.id}`);
      printer.drawLine();
    }

    // --- Items ---
    for (const item of ticketData.items || []) {
      const lineasNombre = envolverTexto(item.nombre, maxChars);
      for (const linea of lineasNombre) {
        printer.println(linea);
      }
      const lineaCantidadPrecio = `${item.cantidad} x $${Number(item.precioUnitario || 0).toFixed(2)}`;
      const strSubtotal = `$${Number(item.subtotal || 0).toFixed(2)}`;
      printer.leftRight(lineaCantidadPrecio, strSubtotal);
    }

    printer.drawLine();
    printer.bold(true);
    printer.leftRight('TOTAL', `$${Number(ticketData.total || 0).toFixed(2)}`);
    printer.bold(false);

    // --- Pagos ---
    const pagos = normalizarPagos(ticketData);
    printer.drawLine();
    printer.println('PAGOS:');
    for (const p of pagos) {
      printer.leftRight(p.metodo, `$${p.monto.toFixed(2)}`);
    }

    // Vuelto: solo si lo pagado supera el total
    const totalPagado = pagos.reduce((s, p) => s + p.monto, 0);
    const vuelto = Math.max(0, totalPagado - Number(ticketData.total || 0));
    if (vuelto > 0.001) {
      printer.leftRight('Vuelto:', `$${vuelto.toFixed(2)}`);
    }

    printer.drawLine();
    printer.alignCenter();

    if (cfg.pieTicket) {
      printer.println(cfg.pieTicket);
    }

    for (let i = 0; i < Number(cfg.lineasDespues) || 0; i++) {
      printer.newLine();
    }

    if (cfg.corteAutomatico) {
      printer.cut();
    }

    await printer.execute();
    return { success: true };
  } catch (error) {
    console.error('Error al imprimir:', error);
    return { success: false, error: error.message };
  }
}
