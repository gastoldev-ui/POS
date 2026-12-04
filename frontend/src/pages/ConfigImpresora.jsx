// frontend/src/pages/ConfigImpresora.jsx
import { useState, useEffect, useMemo } from "react";
import {
  configImpresoraGet,
  configImpresoraPut,
  configImpresoraProbar,
  configImpresoraCalibrar,
  configImpresoraEstado,
} from "../services/configApi.js";

const ANCHOS = [
  { valor: "58mm", label: "58 mm (estándar)" },
  { valor: "80mm", label: "80 mm" },
  { valor: "personalizado", label: "Personalizado" },
];

const TIPOS = [
  { valor: "EPSON", label: "EPSON" },
  { valor: "STAR", label: "STAR" },
  { valor: "Generica", label: "Genérica" },
];

const METODOS = [
  { valor: "directo", label: "Directo (puerto / IP)" },
  { valor: "windows", label: "Windows (cola de impresión)" },
  { valor: "auto", label: "Automático (directo, si falla usa Windows)" },
];

const FORMATOS_FECHA = [
  { valor: "dd/mm/aaaa hh:mm", label: "dd/mm/aaaa hh:mm" },
  { valor: "dd/mm/aaaa", label: "dd/mm/aaaa" },
  { valor: "hh:mm", label: "hh:mm (solo hora)" },
];

const SEPARADORES = [
  { valor: "guiones", label: "Guiones (-)" },
  { valor: "asteriscos", label: "Asteriscos (*)" },
  { valor: "doble", label: "Línea doble (=)" },
  { valor: "ninguno", label: "Ninguno" },
];

const ALINEACIONES = [
  { valor: "centro", label: "Centrado" },
  { valor: "izquierda", label: "Izquierda" },
];

const FUENTES = [
  { valor: "Consolas", label: "Consolas (recomendada)" },
  { valor: "Courier New", label: "Courier New" },
];

const CONFIG_DEFECTO = {
  activo: true,
  tipo: "EPSON",
  metodo: "directo",
  interfaz: "",
  impresoraWindows: "",
  anchoPapel: "58mm",
  caracteresPorLinea: 32,
  juegoCaracteres: "PC850_MULTILINGUAL",
  mostrarLogo: false,
  logoBase64: null,
  logoNombre: null,
  nombreComercio: "DULCE REINO",
  direccion: "",
  telefono: "",
  cuit: "",
  lineaExtra: "",
  alineacionEncabezado: "centro",
  subtitulo: "Ticket de Venta",
  pieTicket: "¡Gracias por su compra!",
  leyendaLegal: "",
  mostrarFechaTicket: true,
  formatoFecha: "dd/mm/aaaa hh:mm",
  mostrarNumeroTicket: true,
  prefijoNumeroTicket: "T-",
  mostrarPrecioUnitario: true,
  mostrarSubtotalItem: true,
  mostrarPagos: true,
  mostrarVuelto: true,
  separador: "guiones",
  totalNegrita: true,
  fuenteTicket: "Consolas",
  tamanoFuente: 9,
  ajustarFuenteAuto: true,
  copias: 1,
  lineasAntes: 0,
  lineasDespues: 2,
  corteAutomatico: true,
};

// ==================== Helpers de vista previa ====================
function centrarTexto(texto, maxChars) {
  const str = String(texto || "");
  if (str.length >= maxChars) return str.slice(0, maxChars);
  const izq = Math.floor((maxChars - str.length) / 2);
  return " ".repeat(izq) + str;
}

function lineaDerecha(izquierda, derecha, maxChars) {
  let izq = String(izquierda || "");
  const der = String(derecha || "");
  const maxIzq = Math.max(0, maxChars - der.length - 1);
  if (izq.length > maxIzq) izq = izq.slice(0, maxIzq);
  const relleno = Math.max(1, maxChars - izq.length - der.length);
  return izq + " ".repeat(relleno) + der;
}

function envolverTexto(texto, maxChars) {
  if (!texto) return [];
  const str = String(texto);
  if (str.length <= maxChars) return [str];
  const lineas = [];
  let restante = str;
  while (restante.length > maxChars) {
    let corte = maxChars;
    const espacio = restante.lastIndexOf(" ", maxChars);
    if (espacio > 0) corte = espacio;
    lineas.push(restante.slice(0, corte));
    restante = restante.slice(corte).trimStart();
  }
  if (restante) lineas.push(restante);
  return lineas;
}

function formatearFecha(fecha, formato) {
  const d = new Date(fecha);
  if (Number.isNaN(d.getTime())) return String(fecha || "");
  const pad = (n) => String(n).padStart(2, "0");
  const dia = pad(d.getDate());
  const mes = pad(d.getMonth() + 1);
  const anio = d.getFullYear();
  const hora = pad(d.getHours());
  const min = pad(d.getMinutes());
  switch (formato) {
    case "dd/mm/aaaa":
      return `${dia}/${mes}/${anio}`;
    case "hh:mm":
      return `${hora}:${min}`;
    case "dd/mm/aaaa hh:mm":
    default:
      return `${dia}/${mes}/${anio} ${hora}:${min}`;
  }
}

function caracterSeparador(separador) {
  switch (separador) {
    case "asteriscos":
      return "*";
    case "doble":
      return "=";
    case "ninguno":
      return "";
    case "guiones":
    default:
      return "-";
  }
}

function construirVistaPrevia(config) {
  const maxChars = Number(config.caracteresPorLinea) || 32;
  const sepChar = caracterSeparador(config.separador);
  const sep = sepChar ? sepChar.repeat(maxChars) : null;
  const alinear =
    config.alineacionEncabezado === "izquierda"
      ? (t) => String(t || "")
      : (t) => centrarTexto(t, maxChars);

  const lineas = [];
  const push = (texto, negrita = false) =>
    lineas.push({ texto: String(texto ?? ""), negrita });
  const pushSep = () => {
    if (sep) push(sep);
  };

  for (let i = 0; i < (Number(config.lineasAntes) || 0); i++) push("");
  push(alinear(config.nombreComercio || "DULCE REINO"), true);
  if (config.subtitulo) push(alinear(config.subtitulo));
  if (config.direccion) push(alinear(config.direccion));
  if (config.telefono) push(alinear(`Tel: ${config.telefono}`));
  if (config.cuit) push(alinear(`CUIT: ${config.cuit}`));
  if (config.lineaExtra) push(alinear(config.lineaExtra));
  if (config.mostrarFechaTicket) {
    push(alinear(formatearFecha(new Date(), config.formatoFecha)));
  }
  pushSep();

  if (config.mostrarNumeroTicket !== false) {
    push(`Ticket #: ${config.prefijoNumeroTicket || "T-"}00001`);
    pushSep();
  }

  const items = [
    { nombre: "Producto de prueba 1", cantidad: 1, precioUnitario: 1000, subtotal: 1000 },
    {
      nombre: "Producto con nombre largo para probar ajuste de ancho de papel",
      cantidad: 2,
      precioUnitario: 500,
      subtotal: 1000,
    },
  ];

  for (const item of items) {
    for (const l of envolverTexto(item.nombre, maxChars)) push(l);
    const mostrarUnitario = config.mostrarPrecioUnitario !== false;
    const mostrarSubtotal = config.mostrarSubtotalItem !== false;
    const izq = mostrarUnitario
      ? `${item.cantidad} x $${item.precioUnitario.toFixed(2)}`
      : `${item.cantidad} u.`;
    const der = mostrarSubtotal ? `$${item.subtotal.toFixed(2)}` : "";
    if (der) push(lineaDerecha(izq, der, maxChars));
    else push(izq);
  }

  pushSep();
  push(lineaDerecha("TOTAL", "$2000.00", maxChars), config.totalNegrita !== false);

  const pagos = [{ metodo: "Efectivo", monto: 2500 }];
  if (config.mostrarPagos !== false) {
    push("PAGOS:");
    for (const p of pagos) {
      push(lineaDerecha(p.metodo, `$${p.monto.toFixed(2)}`, maxChars));
    }
  }
  if (config.mostrarVuelto !== false) {
    const totalPagado = pagos.reduce((s, p) => s + p.monto, 0);
    const vuelto = Math.max(0, totalPagado - 2000);
    if (vuelto > 0.001) push(lineaDerecha("Vuelto:", `$${vuelto.toFixed(2)}`, maxChars));
  }
  pushSep();

  if (config.pieTicket) push(alinear(config.pieTicket));
  if (config.leyendaLegal) push(alinear(config.leyendaLegal));
  for (let i = 0; i < (Number(config.lineasDespues) || 0); i++) push("");

  return lineas;
}

// ==================== Componentes chicos ====================
function Toggle({ id, label, checked, onChange }) {
  return (
    <label
      htmlFor={id}
      className="flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer select-none"
    >
      <input
        id={id}
        type="checkbox"
        checked={checked === true}
        onChange={(e) => onChange(e.target.checked)}
        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
      />
      {label}
    </label>
  );
}

function Seccion({ titulo, children }) {
  return (
    <div className="border-t border-slate-200 pt-4">
      <h3 className="text-xs font-bold text-slate-600 uppercase mb-3">{titulo}</h3>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

function Etiqueta({ children }) {
  return (
    <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
      {children}
    </label>
  );
}

const inputClass =
  "w-full px-2.5 py-1.5 border border-slate-300 rounded text-[13px] bg-white focus:ring-2 focus:ring-blue-500";
const selectClass = inputClass;

export default function ConfigImpresora() {
  const [config, setConfig] = useState(CONFIG_DEFECTO);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [probando, setProbando] = useState(false);
  const [calibrando, setCalibrando] = useState(false);
  const [calibracion, setCalibracion] = useState(null);
  const [estado, setEstado] = useState(null);
  const [mensaje, setMensaje] = useState(null);

  // ==================== Carga inicial ====================
  useEffect(() => {
    async function cargar() {
      setCargando(true);
      try {
        const cfg = await configImpresoraGet();
        setConfig({ ...CONFIG_DEFECTO, ...cfg });
        const est = await configImpresoraEstado();
        setEstado(est);
      } catch (err) {
        setMensaje({ tipo: "error", texto: err.message });
      } finally {
        setCargando(false);
      }
    }
    cargar();
  }, []);

  // ==================== Handlers ====================
  const cambiar = (campo, valor) => {
    setConfig((prev) => ({ ...prev, [campo]: valor }));
    setMensaje(null);
  };

  const manejarLogo = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const lector = new FileReader();
    lector.onload = (ev) => {
      const base64 = ev.target.result.split(",")[1]; // quitar data:image/...;base64,
      setConfig((prev) => ({
        ...prev,
        logoBase64: base64,
        logoNombre: file.name,
        mostrarLogo: true,
      }));
    };
    lector.readAsDataURL(file);
  };

  const quitarLogo = () => {
    setConfig((prev) => ({
      ...prev,
      logoBase64: null,
      logoNombre: null,
      mostrarLogo: false,
    }));
  };

  const guardar = async (e) => {
    e.preventDefault();
    setGuardando(true);
    setMensaje(null);
    try {
      const guardada = await configImpresoraPut(config);
      setConfig({ ...CONFIG_DEFECTO, ...guardada });
      const est = await configImpresoraEstado();
      setEstado(est);
      setMensaje({ tipo: "exito", texto: "Configuración guardada" });
    } catch (err) {
      setMensaje({ tipo: "error", texto: err.message });
    } finally {
      setGuardando(false);
    }
  };

  const probar = async () => {
    setProbando(true);
    setMensaje(null);
    try {
      await configImpresoraProbar(config);
      const est = await configImpresoraEstado();
      setEstado(est);
      setMensaje({
        tipo: "exito",
        texto: "Ticket de prueba enviado a la impresora",
      });
    } catch (err) {
      setMensaje({ tipo: "error", texto: err.message });
    } finally {
      setProbando(false);
    }
  };

  const calibrar = async () => {
    setCalibrando(true);
    setMensaje(null);
    try {
      const r = await configImpresoraCalibrar({
        impresoraWindows: config.impresoraWindows,
        fuenteTicket: config.fuenteTicket,
        tamanoFuente: config.tamanoFuente,
      });
      setCalibracion(r);
      if (r.maxChars) {
        setConfig((prev) => ({ ...prev, caracteresPorLinea: r.maxChars }));
        setMensaje({
          tipo: "exito",
          texto: `Máximo detectado: ${r.maxChars} caracteres a ${r.fontSize} pt. Se aplicó a "Caracteres por línea" (recordá guardar).`,
        });
      }
    } catch (err) {
      setMensaje({ tipo: "error", texto: err.message });
    } finally {
      setCalibrando(false);
    }
  };

  const restaurar = () => {
    setConfig((prev) => ({
      ...CONFIG_DEFECTO,
      // Conservamos la conexión para no romper la impresora configurada.
      activo: prev.activo,
      tipo: prev.tipo,
      metodo: prev.metodo,
      interfaz: prev.interfaz,
      impresoraWindows: prev.impresoraWindows,
      anchoPapel: prev.anchoPapel,
      caracteresPorLinea: prev.caracteresPorLinea,
      juegoCaracteres: prev.juegoCaracteres,
    }));
    setMensaje({
      tipo: "exito",
      texto: "Valores del ticket restaurados (recordá guardar)",
    });
  };

  // ==================== Vista previa ====================
  const vistaPrevia = useMemo(() => construirVistaPrevia(config), [config]);

  // ==================== Render ====================
  if (cargando) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center text-slate-500 text-sm">
        Cargando configuración…
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="sticky top-0 z-50 w-full bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-[1400px] mx-auto px-3 py-2">
          <div className="flex items-center gap-3 flex-wrap sm:flex-nowrap">
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-xl leading-none">🖨️</span>
              <h1 className="text-base font-semibold text-slate-800 leading-none">
                Configuración de Impresora
              </h1>
            </div>

            <nav className="flex items-center gap-0.5 shrink-0">
              <button
                onClick={() => {}}
                className="px-3 py-1.5 text-[13px] font-medium rounded-md bg-blue-50 text-blue-700 border border-blue-200"
              >
                Impresora
              </button>
            </nav>

            <div className="ml-auto">
              <button
                onClick={() => {}}
                className="px-2.5 py-1.5 text-[13px] rounded-md bg-slate-200 hover:bg-slate-300 text-slate-700 font-medium transition-colors"
              >
                ← Volver al POS
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-[1400px] mx-auto px-3 py-4">
        {/* Estado */}
        {estado && (
          <div
            className={`mb-4 p-3 rounded-md text-sm font-medium ${
              estado.configurada
                ? "bg-emerald-50 border border-emerald-200 text-emerald-700"
                : "bg-amber-50 border border-amber-200 text-amber-700"
            }`}
          >
            {estado.configurada ? "✅ " : "⚠️ "}
            {estado.mensaje}
            {estado.activo ? "" : " (impresora deshabilitada)"}
          </div>
        )}

        {/* Mensajes */}
        {mensaje && (
          <div
            className={`mb-4 p-3 rounded-md text-sm font-medium ${
              mensaje.tipo === "exito"
                ? "bg-emerald-50 border border-emerald-200 text-emerald-700"
                : "bg-red-50 border border-red-200 text-red-700"
            }`}
          >
            {mensaje.tipo === "exito" ? "✅ " : "❌ "}
            {mensaje.texto}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Formulario */}
          <div className="lg:col-span-7 bg-white p-6 rounded-xl shadow border border-slate-200">
            <form onSubmit={guardar} className="space-y-4">
              {/* ==================== Conexión ==================== */}
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <Etiqueta>Estado de la impresora</Etiqueta>
                  <select
                    value={String(config.activo)}
                    onChange={(e) => cambiar("activo", e.target.value === "true")}
                    className={selectClass}
                  >
                    <option value="true">Activada</option>
                    <option value="false">Desactivada</option>
                  </select>
                </div>

                <div>
                  <Etiqueta>Tipo de impresora</Etiqueta>
                  <select
                    value={config.tipo}
                    onChange={(e) => cambiar("tipo", e.target.value)}
                    className={selectClass}
                  >
                    {TIPOS.map((t) => (
                      <option key={t.valor} value={t.valor}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <Etiqueta>Método de impresión</Etiqueta>
                  <select
                    value={config.metodo || "directo"}
                    onChange={(e) => cambiar("metodo", e.target.value)}
                    className={selectClass}
                  >
                    {METODOS.map((m) => (
                      <option key={m.valor} value={m.valor}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Directo usa puerto/IP. Windows usa la cola de impresión del
                    sistema. Automático intenta directo y cae a Windows si falla.
                  </p>
                </div>

                {config.metodo !== "windows" && (
                  <div>
                    <Etiqueta>Interfaz de conexión</Etiqueta>
                    <input
                      type="text"
                      value={config.interfaz || ""}
                      onChange={(e) => cambiar("interfaz", e.target.value)}
                      placeholder="tcp://192.168.1.50:9100 o COM3"
                      className={inputClass}
                    />
                    <p className="text-[11px] text-slate-400 mt-1">
                      Ejemplos: tcp://192.168.1.50:9100, COM3, /dev/usb/lp0
                    </p>
                  </div>
                )}

                {(config.metodo === "windows" || config.metodo === "auto") && (
                  <div>
                    <Etiqueta>Impresora de Windows</Etiqueta>
                    <input
                      type="text"
                      value={config.impresoraWindows || ""}
                      onChange={(e) => cambiar("impresoraWindows", e.target.value)}
                      placeholder="POS58 Printer"
                      className={inputClass}
                    />
                    <p className="text-[11px] text-slate-400 mt-1">
                      Nombre exacto de la cola de impresión en Windows.
                    </p>
                  </div>
                )}

                <div>
                  <Etiqueta>Ancho de papel</Etiqueta>
                  <select
                    value={config.anchoPapel}
                    onChange={(e) => {
                      cambiar("anchoPapel", e.target.value);
                      if (e.target.value === "58mm") cambiar("caracteresPorLinea", 32);
                      if (e.target.value === "80mm") cambiar("caracteresPorLinea", 48);
                    }}
                    className={selectClass}
                  >
                    {ANCHOS.map((a) => (
                      <option key={a.valor} value={a.valor}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <Etiqueta>Caracteres por línea</Etiqueta>
                  <input
                    type="number"
                    value={config.caracteresPorLinea || 32}
                    onChange={(e) =>
                      cambiar("caracteresPorLinea", Number(e.target.value) || 32)
                    }
                    min="8"
                    max="80"
                    className={inputClass}
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Usá “Detectar máximo” para ajustarlo al papel real.
                  </p>
                </div>

                <div className="col-span-2">
                  <Etiqueta>Juego de caracteres</Etiqueta>
                  <select
                    value={config.juegoCaracteres}
                    onChange={(e) => cambiar("juegoCaracteres", e.target.value)}
                    className={selectClass}
                  >
                    <option value="PC850_MULTILINGUAL">
                      PC850_MULTILINGUAL (acentos y ñ)
                    </option>
                    <option value="PC858_EURO">PC858_EURO</option>
                    <option value="CP437">CP437 (EE. UU.)</option>
                  </select>
                </div>
              </div>

              {/* ==================== Datos del comercio ==================== */}
              <Seccion titulo="Datos del comercio">
                <div className="flex items-center gap-2">
                  <input
                    id="mostrarLogo"
                    type="checkbox"
                    checked={config.mostrarLogo === true}
                    onChange={(e) => cambiar("mostrarLogo", e.target.checked)}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <label
                    htmlFor="mostrarLogo"
                    className="text-sm font-medium text-slate-700 cursor-pointer select-none"
                  >
                    Mostrar logo en vez del nombre del comercio
                  </label>
                  {config.mostrarLogo && config.logoBase64 && (
                    <button
                      type="button"
                      onClick={quitarLogo}
                      className="ml-2 text-[11px] text-red-600 hover:underline"
                    >
                      quitar logo
                    </button>
                  )}
                </div>

                {config.mostrarLogo && config.logoNombre ? (
                  <div className="text-xs text-slate-500">🖼️ {config.logoNombre}</div>
                ) : null}

                {!config.mostrarLogo ? (
                  <div>
                    <Etiqueta>Nombre del comercio</Etiqueta>
                    <input
                      type="text"
                      value={config.nombreComercio || ""}
                      onChange={(e) => cambiar("nombreComercio", e.target.value)}
                      placeholder="DULCE REINO"
                      className={inputClass}
                    />
                  </div>
                ) : (
                  <div>
                    <Etiqueta>Subir logo</Etiqueta>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={manejarLogo}
                      className="w-full text-sm text-slate-600 file:mr-2 file:py-1 file:px-2 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Etiqueta>Dirección</Etiqueta>
                    <input
                      type="text"
                      value={config.direccion || ""}
                      onChange={(e) => cambiar("direccion", e.target.value)}
                      placeholder="Av. Siempre Viva 742"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <Etiqueta>Teléfono</Etiqueta>
                    <input
                      type="text"
                      value={config.telefono || ""}
                      onChange={(e) => cambiar("telefono", e.target.value)}
                      placeholder="11 5555-5555"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <Etiqueta>CUIT / CUIL</Etiqueta>
                    <input
                      type="text"
                      value={config.cuit || ""}
                      onChange={(e) => cambiar("cuit", e.target.value)}
                      placeholder="20-12345678-9"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <Etiqueta>Línea extra</Etiqueta>
                    <input
                      type="text"
                      value={config.lineaExtra || ""}
                      onChange={(e) => cambiar("lineaExtra", e.target.value)}
                      placeholder="Sucursal Centro"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <Etiqueta>Alineación del encabezado</Etiqueta>
                    <select
                      value={config.alineacionEncabezado || "centro"}
                      onChange={(e) => cambiar("alineacionEncabezado", e.target.value)}
                      className={selectClass}
                    >
                      {ALINEACIONES.map((a) => (
                        <option key={a.valor} value={a.valor}>
                          {a.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Etiqueta>Subtítulo del ticket</Etiqueta>
                    <input
                      type="text"
                      value={config.subtitulo || ""}
                      onChange={(e) => cambiar("subtitulo", e.target.value)}
                      placeholder="Ticket de Venta"
                      className={inputClass}
                    />
                  </div>
                </div>
              </Seccion>

              {/* ==================== Contenido ==================== */}
              <Seccion titulo="Contenido del ticket">
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col justify-end">
                    <Toggle
                      id="mostrarNumeroTicket"
                      label="Mostrar N° de ticket"
                      checked={config.mostrarNumeroTicket !== false}
                      onChange={(v) => cambiar("mostrarNumeroTicket", v)}
                    />
                  </div>
                  <div>
                    <Etiqueta>Prefijo del N°</Etiqueta>
                    <input
                      type="text"
                      value={config.prefijoNumeroTicket || ""}
                      onChange={(e) => cambiar("prefijoNumeroTicket", e.target.value)}
                      placeholder="T-"
                      className={inputClass}
                    />
                  </div>

                  <div className="flex flex-col justify-end">
                    <Toggle
                      id="mostrarFechaTicket"
                      label="Mostrar fecha y hora"
                      checked={config.mostrarFechaTicket === true}
                      onChange={(v) => cambiar("mostrarFechaTicket", v)}
                    />
                  </div>
                  <div>
                    <Etiqueta>Formato de fecha</Etiqueta>
                    <select
                      value={config.formatoFecha || "dd/mm/aaaa hh:mm"}
                      onChange={(e) => cambiar("formatoFecha", e.target.value)}
                      className={selectClass}
                    >
                      {FORMATOS_FECHA.map((f) => (
                        <option key={f.valor} value={f.valor}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <Toggle
                    id="mostrarPrecioUnitario"
                    label="Mostrar precio unitario"
                    checked={config.mostrarPrecioUnitario !== false}
                    onChange={(v) => cambiar("mostrarPrecioUnitario", v)}
                  />
                  <Toggle
                    id="mostrarSubtotalItem"
                    label="Mostrar subtotal por ítem"
                    checked={config.mostrarSubtotalItem !== false}
                    onChange={(v) => cambiar("mostrarSubtotalItem", v)}
                  />
                  <Toggle
                    id="mostrarPagos"
                    label="Mostrar pagos"
                    checked={config.mostrarPagos !== false}
                    onChange={(v) => cambiar("mostrarPagos", v)}
                  />
                  <Toggle
                    id="mostrarVuelto"
                    label="Mostrar vuelto"
                    checked={config.mostrarVuelto !== false}
                    onChange={(v) => cambiar("mostrarVuelto", v)}
                  />
                </div>
              </Seccion>

              {/* ==================== Texto y calibración ==================== */}
              <Seccion titulo="Texto y calibración">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Etiqueta>Fuente</Etiqueta>
                    <select
                      value={config.fuenteTicket || "Consolas"}
                      onChange={(e) => cambiar("fuenteTicket", e.target.value)}
                      className={selectClass}
                    >
                      {FUENTES.map((f) => (
                        <option key={f.valor} value={f.valor}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Etiqueta>Tamaño de texto (pt)</Etiqueta>
                    <input
                      type="number"
                      value={config.tamanoFuente || 9}
                      onChange={(e) =>
                        cambiar("tamanoFuente", Number(e.target.value) || 9)
                      }
                      min="5"
                      max="20"
                      step="0.5"
                      className={inputClass}
                    />
                    <p className="text-[11px] text-slate-400 mt-1">
                      Más pt = letra más grande y menos caracteres por línea.
                    </p>
                  </div>
                  <div className="col-span-2">
                    <Toggle
                      id="ajustarFuenteAuto"
                      label="Ajustar automáticamente si el texto no entra"
                      checked={config.ajustarFuenteAuto !== false}
                      onChange={(v) => cambiar("ajustarFuenteAuto", v)}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 rounded-md border border-slate-200 bg-slate-50 p-3">
                  <button
                    type="button"
                    onClick={calibrar}
                    disabled={calibrando}
                    className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-[13px] font-medium py-2 px-3 rounded transition-colors"
                  >
                    {calibrando ? "📏 Midiendo..." : "📏 Detectar máximo"}
                  </button>
                  {calibracion?.maxChars ? (
                    <span className="text-[12px] text-slate-600">
                      Detectado: <strong>{calibracion.maxChars}</strong> caracteres
                      · {calibracion.fontSize} pt · {calibracion.printableWidthPx} px
                    </span>
                  ) : (
                    <span className="text-[12px] text-slate-500">
                      Mide el ancho real del papel sin imprimir.
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400">
                  La detección usa la fuente y el tamaño elegidos, y aplica el
                  resultado a “Caracteres por línea”. Después recordá guardar.
                </p>
              </Seccion>

              {/* ==================== Formato y pie ==================== */}
              <Seccion titulo="Formato y pie">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Etiqueta>Separador</Etiqueta>
                    <select
                      value={config.separador || "guiones"}
                      onChange={(e) => cambiar("separador", e.target.value)}
                      className={selectClass}
                    >
                      {SEPARADORES.map((s) => (
                        <option key={s.valor} value={s.valor}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Etiqueta>Copias por defecto</Etiqueta>
                    <input
                      type="number"
                      value={config.copias || 1}
                      onChange={(e) => cambiar("copias", Number(e.target.value) || 1)}
                      min="1"
                      max="10"
                      className={inputClass}
                    />
                  </div>

                  <div className="flex flex-col justify-end">
                    <Toggle
                      id="totalNegrita"
                      label="Total en negrita"
                      checked={config.totalNegrita !== false}
                      onChange={(v) => cambiar("totalNegrita", v)}
                    />
                  </div>
                  <div className="flex flex-col justify-end">
                    <Toggle
                      id="corteAutomatico"
                      label="Corte automático al finalizar"
                      checked={config.corteAutomatico === true}
                      onChange={(v) => cambiar("corteAutomatico", v)}
                    />
                  </div>

                  <div>
                    <Etiqueta>Líneas en blanco antes</Etiqueta>
                    <input
                      type="number"
                      value={config.lineasAntes || 0}
                      onChange={(e) => cambiar("lineasAntes", Number(e.target.value) || 0)}
                      min="0"
                      max="10"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <Etiqueta>Líneas en blanco después</Etiqueta>
                    <input
                      type="number"
                      value={config.lineasDespues || 0}
                      onChange={(e) =>
                        cambiar("lineasDespues", Number(e.target.value) || 0)
                      }
                      min="0"
                      max="10"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <Etiqueta>Pie del ticket</Etiqueta>
                    <input
                      type="text"
                      value={config.pieTicket || ""}
                      onChange={(e) => cambiar("pieTicket", e.target.value)}
                      placeholder="¡Gracias por su compra!"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <Etiqueta>Leyenda legal</Etiqueta>
                    <input
                      type="text"
                      value={config.leyendaLegal || ""}
                      onChange={(e) => cambiar("leyendaLegal", e.target.value)}
                      placeholder="No válido como factura"
                      className={inputClass}
                    />
                  </div>
                </div>
              </Seccion>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={guardando || probando}
                  onClick={probar}
                  className="flex-1 min-w-[140px] bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-[13px] font-medium py-2 rounded transition-colors flex items-center justify-center gap-2"
                >
                  {probando ? "🖨️ Probando..." : "🖨️ Probar impresión"}
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="bg-slate-600 hover:bg-slate-700 disabled:opacity-60 text-white text-[13px] font-medium py-2 px-4 rounded transition-colors"
                >
                  {guardando ? "Guardando..." : "💾 Guardar configuración"}
                </button>
                <button
                  type="button"
                  onClick={restaurar}
                  className="bg-slate-200 hover:bg-slate-300 text-slate-700 text-[13px] font-medium py-2 px-4 rounded transition-colors"
                >
                  ↺ Restaurar
                </button>
              </div>
            </form>
          </div>

          {/* Vista previa */}
          <div className="lg:col-span-5 bg-white p-6 rounded-xl shadow border border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold text-slate-600 uppercase">
                Vista previa del ticket
              </h3>
              <span className="text-[10px] text-slate-400">
                {config.anchoPapel} · {config.caracteresPorLinea || 32} car. ·{" "}
                {config.tamanoFuente || 9} pt
              </span>
            </div>

            <div
              className={`border border-slate-300 rounded p-3 bg-white font-mono leading-tight mx-auto w-fit max-w-full overflow-x-auto ${
                config.anchoPapel === "80mm" ? "min-w-[320px]" : "min-w-[224px]"
              }`}
              style={{
                fontSize: `${Math.max(8, (config.tamanoFuente || 9) * 1.25)}px`,
              }}
            >
              {vistaPrevia.map((l, i) => (
                <div
                  key={i}
                  className={`whitespace-pre ${l.negrita ? "font-bold" : ""}`}
                >
                  {l.texto || "\u00A0"}
                </div>
              ))}
            </div>

            <p className="mt-3 text-[11px] text-slate-500">
              Esta vista previa se actualiza en vivo. El resultado real depende
              del ancho de papel y la impresora seleccionada.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
