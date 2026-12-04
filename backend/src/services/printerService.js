// backend/src/services/printerService.js
import { printer as ThermalPrinter, types as PrinterTypes } from 'node-thermal-printer';
import { leerConfigImpresora } from './configService.js';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { execFileSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SCRIPT_IMPRESORA_WINDOWS = path.join(__dirname, 'print_gdi.ps1');

// Marca de control que le indica al script GDI que esa línea va en negrita.
// Se quita antes de dibujar el texto.
const MARCA_NEGRITA = '\u0001';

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
 * Centra un texto dentro del ancho de caracteres indicado.
 */
function centrarTexto(texto, maxChars) {
  const str = String(texto || '');
  if (str.length >= maxChars) return str.slice(0, maxChars);
  const izq = Math.floor((maxChars - str.length) / 2);
  return ' '.repeat(izq) + str;
}

/**
 * Arma una línea con un texto a la izquierda y otro alineado a la derecha,
 * rellenando con espacios hasta el ancho máximo.
 */
function lineaDerecha(izquierda, derecha, maxChars) {
  let izq = String(izquierda || '');
  const der = String(derecha || '');
  const maxIzq = Math.max(0, maxChars - der.length - 1);
  if (izq.length > maxIzq) izq = izq.slice(0, maxIzq);
  const relleno = Math.max(1, maxChars - izq.length - der.length);
  return izq + ' '.repeat(relleno) + der;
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
 * Formatea una fecha según la opción elegida en la configuración.
 */
function formatearFecha(fecha, formato) {
  const d = new Date(fecha);
  if (Number.isNaN(d.getTime())) return String(fecha || '');
  const pad = (n) => String(n).padStart(2, '0');
  const dia = pad(d.getDate());
  const mes = pad(d.getMonth() + 1);
  const anio = d.getFullYear();
  const hora = pad(d.getHours());
  const min = pad(d.getMinutes());

  switch (formato) {
    case 'dd/mm/aaaa':
      return `${dia}/${mes}/${anio}`;
    case 'hh:mm':
      return `${hora}:${min}`;
    case 'dd/mm/aaaa hh:mm':
    default:
      return `${dia}/${mes}/${anio} ${hora}:${min}`;
  }
}

/**
 * Devuelve el carácter del separador configurado.
 */
function caracterSeparador(separador) {
  switch (separador) {
    case 'asteriscos':
      return '*';
    case 'doble':
      return '=';
    case 'ninguno':
      return '';
    case 'guiones':
    default:
      return '-';
  }
}

/**
 * Aplica el prefijo configurado al número de ticket. Si el ID ya viene con
 * un prefijo tipo "T-00001", lo reemplaza por el configurado.
 */
function formatearIdTicket(id, prefijo) {
  const str = String(id || '');
  if (!prefijo) return str;
  if (/^[A-Za-z]+-/.test(str)) return str.replace(/^[A-Za-z]+-/, prefijo);
  return `${prefijo}${str}`;
}

/**
 * Devuelve una función de alineación según la configuración.
 */
function alinearTexto(alineacion, maxChars) {
  if (alineacion === 'izquierda') return (texto) => String(texto || '');
  return (texto) => centrarTexto(texto, maxChars);
}

/**
 * Genera el contenido del ticket en texto plano con columnas alineadas
 * (para enviarlo a la cola de impresión de Windows).
 */
export function generarTextoTicket(ticketData, cfg) {
  const maxChars = Number(cfg.caracteresPorLinea) || 32;
  const separador = caracterSeparador(cfg.separador);
  const lineaSep = separador ? separador.repeat(maxChars) : null;
  const alinear = alinearTexto(cfg.alineacionEncabezado, maxChars);
  const lineas = [];
  const push = (t = '') => lineas.push(String(t));
  const pushSeparador = () => {
    if (lineaSep) push(lineaSep);
  };

  for (let i = 0; i < (Number(cfg.lineasAntes) || 0); i++) push('');

  // --- Encabezado ---
  // El nombre del comercio va siempre en negrita.
  push(MARCA_NEGRITA + alinear(cfg.nombreComercio || 'DULCE REINO'));
  if (cfg.subtitulo) push(alinear(cfg.subtitulo));
  if (cfg.direccion) push(alinear(cfg.direccion));
  if (cfg.telefono) push(alinear(`Tel: ${cfg.telefono}`));
  if (cfg.cuit) push(alinear(`CUIT: ${cfg.cuit}`));
  if (cfg.lineaExtra) push(alinear(cfg.lineaExtra));
  if (cfg.mostrarFechaTicket && ticketData.fecha) {
    push(alinear(formatearFecha(ticketData.fecha, cfg.formatoFecha)));
  }

  pushSeparador();

  // --- Nro. de ticket ---
  if (cfg.mostrarNumeroTicket !== false && ticketData.id) {
    push(
      `Ticket #: ${formatearIdTicket(ticketData.id, cfg.prefijoNumeroTicket)}`,
    );
    pushSeparador();
  }

  // --- Items ---
  for (const item of ticketData.items || []) {
    for (const l of envolverTexto(item.nombre, maxChars)) push(l);
    const cantidad = Number(item.cantidad) || 0;
    const unitario = Number(item.precioUnitario) || 0;
    const subtotal = Number(item.subtotal) || 0;
    const mostrarUnitario = cfg.mostrarPrecioUnitario !== false;
    const mostrarSubtotal = cfg.mostrarSubtotalItem !== false;
    const izq = mostrarUnitario
      ? `${cantidad} x $${unitario.toFixed(2)}`
      : `${cantidad} u.`;
    const der = mostrarSubtotal ? `$${subtotal.toFixed(2)}` : '';
    if (der) push(lineaDerecha(izq, der, maxChars));
    else push(izq);
  }

  pushSeparador();

  // --- Total ---
  const lineaTotal = lineaDerecha(
    'TOTAL',
    `$${Number(ticketData.total || 0).toFixed(2)}`,
    maxChars,
  );
  push((cfg.totalNegrita !== false ? MARCA_NEGRITA : '') + lineaTotal);

  // --- Pagos ---
  const pagos = normalizarPagos(ticketData);
  if (cfg.mostrarPagos !== false) {
    push('PAGOS:');
    for (const p of pagos) {
      push(lineaDerecha(p.metodo, `$${p.monto.toFixed(2)}`, maxChars));
    }
  }

  // --- Vuelto ---
  if (cfg.mostrarVuelto !== false) {
    const totalPagado = pagos.reduce((s, p) => s + p.monto, 0);
    const vuelto = Math.max(0, totalPagado - Number(ticketData.total || 0));
    if (vuelto > 0.001) {
      push(lineaDerecha('Vuelto:', `$${vuelto.toFixed(2)}`, maxChars));
    }
  }

  pushSeparador();

  // --- Pie ---
  if (cfg.pieTicket) push(alinear(cfg.pieTicket));
  if (cfg.leyendaLegal) push(alinear(cfg.leyendaLegal));

  for (let i = 0; i < (Number(cfg.lineasDespues) || 0); i++) push('');
  return lineas.join('\n');
}

/**
 * Envía contenido de texto a una impresora de Windows mediante PowerShell
 * y la cola de impresión del sistema (GDI / PrintDocument).
 */
function enviarImpresoraWindows(
  nombreImpresora,
  contenido,
  copias = 1,
  opciones = {},
) {
  const tmp = path.join(os.tmpdir(), `pos_ticket_${Date.now()}.txt`);
  fs.writeFileSync(tmp, contenido, 'utf-8');
  try {
    execFileSync(
      'powershell',
      [
        '-NoProfile',
        '-ExecutionPolicy',
        'Bypass',
        '-File',
        SCRIPT_IMPRESORA_WINDOWS,
        '-Mode',
        'print',
        '-PrinterName',
        nombreImpresora,
        '-FilePath',
        tmp,
        '-Copies',
        String(Math.max(1, Number(copias) || 1)),
        '-FontName',
        opciones.fuente || 'Consolas',
        '-FontSize',
        String(Number(opciones.tamano) || 9),
        '-AdjustAuto',
        opciones.ajustarAuto === false ? 'false' : 'true',
      ],
      { stdio: 'pipe' },
    );
    return { success: true };
  } catch (e) {
    return { success: false, error: e.message };
  } finally {
    try {
      fs.unlinkSync(tmp);
    } catch {}
  }
}

/**
 * Detecta cuántos caracteres entran realmente en el ancho del papel para
 * una fuente y tamaño dados, sin imprimir. Devuelve métricas del papel.
 */
export async function calibrarImpresora(config = null) {
  const cfg = config || leerConfigImpresora();
  if (!cfg.impresoraWindows) {
    return {
      success: false,
      error: 'No se configuró el nombre de la impresora de Windows',
    };
  }
  try {
    const salida = execFileSync(
      'powershell',
      [
        '-NoProfile',
        '-ExecutionPolicy',
        'Bypass',
        '-File',
        SCRIPT_IMPRESORA_WINDOWS,
        '-Mode',
        'calibrate',
        '-PrinterName',
        cfg.impresoraWindows,
        '-FontName',
        cfg.fuenteTicket || 'Consolas',
        '-FontSize',
        String(Number(cfg.tamanoFuente) || 9),
      ],
      { stdio: 'pipe', encoding: 'utf-8' },
    );

    // Tomamos la última línea que sea JSON (por si PowerShell imprime warnings).
    const lineas = String(salida)
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const json = lineas.reverse().find((l) => l.startsWith('{'));
    if (!json) {
      return { success: false, error: 'La calibración no devolvió datos' };
    }
    const data = JSON.parse(json);
    if (data.error) return { success: false, error: data.error };
    if (!data.maxChars) {
      return { success: false, error: 'No se pudo medir el ancho del papel' };
    }
    return { success: true, ...data };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * Imprime un ticket por ESC/POS directo (una sola copia).
 * Devuelve { conectada } para que el llamador decida el fallback.
 */
async function imprimirDirecto(ticketData, cfg, interfaz) {
  const maxCharsBase = Number(cfg.caracteresPorLinea) || 32;
  const separador = caracterSeparador(cfg.separador);

  // En ESC/POS el tamaño se expresa como multiplicador (0 = 1x, 1 = 2x, ...).
  const tamano = Number(cfg.tamanoFuente) || 9;
  const escala = tamano >= 13 ? 2 : tamano >= 11 ? 1 : 0;
  const maxChars = Math.max(10, Math.floor(maxCharsBase / (escala + 1)));

  // La construcción va DENTRO del try para que un fallo del driver
  // no tire abajo el proceso del backend (evita el 502).
  const printer = new ThermalPrinter({
    type: cfg.tipo === 'STAR' ? PrinterTypes.STAR : PrinterTypes.EPSON,
    interface: interfaz,
    characterSet: cfg.juegoCaracteres || 'PC850_MULTILINGUAL',
    removeSpecialCharacters: false,
    lineCharacter: separador || '-',
    width: maxChars,
  });

  const isConnected = await printer.isPrinterConnected();
  if (!isConnected) return { conectada: false };

  if (escala > 0) printer.setTextSize(escala, escala);

  const alinear = () => {
    if (cfg.alineacionEncabezado === 'izquierda') printer.alignLeft();
    else printer.alignCenter();
  };
  const dibujarSeparador = () => {
    if (separador) printer.drawLine();
  };

  for (let i = 0; i < (Number(cfg.lineasAntes) || 0); i++) {
    printer.newLine();
  }

  // --- Encabezado ---
  alinear();
  if (cfg.mostrarLogo && cfg.logoBase64) {
    try {
      const imgBuffer = Buffer.from(cfg.logoBase64, 'base64');
      printer.printImage(imgBuffer);
    } catch {
      printer.bold(true);
      printer.println(cfg.nombreComercio || 'DULCE REINO');
    }
  } else {
    printer.bold(true);
    printer.println(cfg.nombreComercio || 'DULCE REINO');
  }

  printer.bold(false);
  if (cfg.subtitulo) printer.println(cfg.subtitulo);
  if (cfg.direccion) printer.println(cfg.direccion);
  if (cfg.telefono) printer.println(`Tel: ${cfg.telefono}`);
  if (cfg.cuit) printer.println(`CUIT: ${cfg.cuit}`);
  if (cfg.lineaExtra) printer.println(cfg.lineaExtra);
  if (cfg.mostrarFechaTicket && ticketData.fecha) {
    printer.println(formatearFecha(ticketData.fecha, cfg.formatoFecha));
  }

  dibujarSeparador();

  // --- Nro. de ticket ---
  printer.alignLeft();
  if (cfg.mostrarNumeroTicket !== false && ticketData.id) {
    printer.println(
      `Ticket #: ${formatearIdTicket(ticketData.id, cfg.prefijoNumeroTicket)}`,
    );
    dibujarSeparador();
  }

  // --- Items ---
  for (const item of ticketData.items || []) {
    const lineasNombre = envolverTexto(item.nombre, maxChars);
    for (const linea of lineasNombre) printer.println(linea);

    const mostrarUnitario = cfg.mostrarPrecioUnitario !== false;
    const mostrarSubtotal = cfg.mostrarSubtotalItem !== false;
    const izq = mostrarUnitario
      ? `${item.cantidad} x $${Number(item.precioUnitario || 0).toFixed(2)}`
      : `${item.cantidad} u.`;
    const der = mostrarSubtotal
      ? `$${Number(item.subtotal || 0).toFixed(2)}`
      : '';
    if (der) printer.leftRight(izq, der);
    else printer.println(izq);
  }

  dibujarSeparador();

  // --- Total ---
  if (cfg.totalNegrita !== false) printer.bold(true);
  printer.leftRight('TOTAL', `$${Number(ticketData.total || 0).toFixed(2)}`);
  printer.bold(false);

  // --- Pagos ---
  const pagos = normalizarPagos(ticketData);
  if (cfg.mostrarPagos !== false) {
    printer.println('PAGOS:');
    for (const p of pagos) {
      printer.leftRight(p.metodo, `$${p.monto.toFixed(2)}`);
    }
  }

  // --- Vuelto ---
  if (cfg.mostrarVuelto !== false) {
    const totalPagado = pagos.reduce((s, p) => s + p.monto, 0);
    const vuelto = Math.max(0, totalPagado - Number(ticketData.total || 0));
    if (vuelto > 0.001) {
      printer.leftRight('Vuelto:', `$${vuelto.toFixed(2)}`);
    }
  }

  dibujarSeparador();
  alinear();

  // --- Pie ---
  if (cfg.pieTicket) printer.println(cfg.pieTicket);
  if (cfg.leyendaLegal) printer.println(cfg.leyendaLegal);

  for (let i = 0; i < (Number(cfg.lineasDespues) || 0); i++) {
    printer.newLine();
  }

  if (cfg.corteAutomatico) printer.cut();

  await printer.execute();
  return { conectada: true, success: true };
}

/**
 * Genera e imprime un ticket usando ESC/POS (directo) o la cola de Windows.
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

    // ── Método de impresión ─────────────────────────────────────────
    const metodo = cfg.metodo || 'directo';
    const interfaz = cfg.interfaz || process.env.PRINTER_INTERFACE;
    const copias = Math.max(1, Number(cfg.copias) || 1);

    console.log(
      `🖨️  [printer] Método: ${metodo} | Interfaz: ${interfaz || '(vacía)'} | Impresora Windows: ${cfg.impresoraWindows || '(vacía)'} | Copias: ${copias} | Fuente: ${cfg.fuenteTicket || 'Consolas'} ${cfg.tamanoFuente || 9}pt`,
    );

    const imprimirPorWindows = () => {
      if (!cfg.impresoraWindows) {
        console.log('❌ [printer] No hay nombre de impresora de Windows');
        return {
          success: false,
          error: 'No se configuró el nombre de la impresora de Windows',
        };
      }
      const texto = generarTextoTicket(ticketData, cfg);
      console.log('🖨️  [printer] Llamando a enviarImpresoraWindows...');
      const resultado = enviarImpresoraWindows(
        cfg.impresoraWindows,
        texto,
        copias,
        {
          fuente: cfg.fuenteTicket || 'Consolas',
          tamano: cfg.tamanoFuente,
          ajustarAuto: cfg.ajustarFuenteAuto,
        },
      );
      console.log(
        `🖨️  [printer] Resultado Windows: ${JSON.stringify(resultado)}`,
      );
      return resultado;
    };

    // Impresión por cola de Windows
    if (metodo === 'windows') {
      console.log('🖨️  [printer] Entrando a modo Windows directo');
      return imprimirPorWindows();
    }

    // Modo automático: intento directo y, si falla, caigo a Windows
    let usarDirecto = true;
    if (metodo === 'auto') {
      if (interfaz) {
        console.log('🖨️  [printer] Auto: usará directo (tiene interfaz)');
        usarDirecto = true;
      } else if (cfg.impresoraWindows) {
        console.log('🖨️  [printer] Auto: usará Windows (no tiene interfaz)');
        usarDirecto = false;
      } else {
        console.log(
          '🖨️  [printer] Sin interfaz ni impresora de Windows → skip (modo dev)',
        );
        return {
          success: true,
          skipped: true,
          error: 'Impresora no configurada (modo dev)',
        };
      }
    }

    // Guard de desarrollo para modo directo
    if (usarDirecto && !interfaz) {
      if (metodo === 'auto' && cfg.impresoraWindows) {
        return imprimirPorWindows();
      }
      console.log(
        '🖨️  [printer] Interfaz no seteada → skip impresión (modo dev)',
      );
      return {
        success: true,
        skipped: true,
        error: 'Impresora no configurada (modo dev)',
      };
    }

    if (usarDirecto) {
      for (let copia = 1; copia <= copias; copia++) {
        if (copias > 1) {
          console.log(`🖨️  [printer] Copia ${copia} de ${copias} (directo)`);
        }
        const resultado = await imprimirDirecto(ticketData, cfg, interfaz);
        if (!resultado.conectada) {
          // Si estamos en modo auto, intentar fallback a Windows
          if (metodo === 'auto' && cfg.impresoraWindows) {
            console.log(
              '🖨️  [printer] Fallback a impresora de Windows tras error directo',
            );
            return imprimirPorWindows();
          }
          return { success: false, error: 'Impresora no conectada' };
        }
      }
      return { success: true };
    }

    // Modo auto sin interfaz pero con impresora Windows configurada
    return imprimirPorWindows();
  } catch (error) {
    console.error('Error al imprimir:', error);
    return { success: false, error: error.message };
  }
}
