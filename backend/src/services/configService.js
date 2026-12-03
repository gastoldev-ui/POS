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
  interfaz: '', // tcp://192.168.1.50:9100 | /dev/usb/lp0 | /dev/ttyS0
  anchoPapel: '58mm', // 58mm | 80mm | personalizado
  caracteresPorLinea: 32,
  juegoCaracteres: 'PC850_MULTILINGUAL',
  mostrarLogo: false,
  logoBase64: null,
  logoNombre: null,
  nombreComercio: 'DULCE REINO',
  subtitulo: 'Ticket de Venta',
  pieTicket: '¡Gracias por su compra!',
  mostrarFechaTicket: true,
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
