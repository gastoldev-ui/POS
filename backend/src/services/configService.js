// backend/src/services/configService.js
// Persistencia de la configuración de la impresora térmica en JSON.
// Cuando crezca, se puede migrar a MariaDB sin tocar el resto del código.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '../../data/pos');
const CONFIG_DIR = path.join(DATA_DIR, 'config');
const CONFIG_PATH = path.join(CONFIG_DIR, 'impresora.json');

const CONFIG_DEFECTO = {
  activo: true,
  tipo: 'EPSON', // EPSON | STAR | Generica
  metodo: 'directo', // directo | windows | auto
  interfaz: '', // tcp://192.168.1.50:9100 | /dev/usb/lp0 | /dev/ttyS0 (solo directo)
  impresoraWindows: '', // nombre de la cola de Windows, ej: "POS58 Printer" (solo windows/auto)
  anchoPapel: '58mm', // 58mm | 80mm | personalizado
  caracteresPorLinea: 32,
  juegoCaracteres: 'PC850_MULTILINGUAL',
  mostrarLogo: false,
  logoBase64: null,
  logoNombre: null,
  // Datos del comercio
  nombreComercio: 'DULCE REINO',
  direccion: '',
  telefono: '',
  cuit: '',
  lineaExtra: '',
  alineacionEncabezado: 'centro', // centro | izquierda
  subtitulo: 'Ticket de Venta',
  pieTicket: '¡Gracias por su compra!',
  leyendaLegal: '',
  // Contenido del ticket
  mostrarFechaTicket: true,
  formatoFecha: 'dd/mm/aaaa hh:mm', // dd/mm/aaaa hh:mm | dd/mm/aaaa | hh:mm
  mostrarNumeroTicket: true,
  prefijoNumeroTicket: 'T-',
  mostrarPrecioUnitario: true,
  mostrarSubtotalItem: true,
  mostrarPagos: true,
  mostrarVuelto: true,
  // Formato
  fuenteTicket: 'Consolas', // Consolas | Courier New
  tamanoFuente: 9, // puntos (solo Windows/GDI)
  ajustarFuenteAuto: true, // achica la fuente si la línea no entra
  separador: 'guiones', // guiones | asteriscos | doble | ninguno
  totalNegrita: true,
  copias: 1,
  lineasAntes: 0,
  lineasDespues: 2,
  corteAutomatico: true,
};

function asegurarDir() {
  if (!fs.existsSync(CONFIG_DIR)) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true });
  }
}

export function leerConfigImpresora() {
  asegurarDir();
  if (!fs.existsSync(CONFIG_PATH)) {
    return { ...CONFIG_DEFECTO };
  }
  try {
    const guardada = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
    return { ...CONFIG_DEFECTO, ...guardada };
  } catch {
    return { ...CONFIG_DEFECTO };
  }
}

export function guardarConfigImpresora(config) {
  asegurarDir();
  const aGuardar = { ...CONFIG_DEFECTO, ...config };
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(aGuardar, null, 2), 'utf-8');
  return aGuardar;
}

export function rutaConfigImpresora() {
  return CONFIG_PATH;
}
