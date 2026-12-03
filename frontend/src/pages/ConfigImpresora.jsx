// frontend/src/pages/ConfigImpresora.jsx
import { useState, useEffect, useCallback } from "react";
import {
  configImpresoraGet,
  configImpresoraPut,
  configImpresoraProbar,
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

export default function ConfigImpresora() {
  const [config, setConfig] = useState({
    activo: true,
    tipo: "EPSON",
    interfaz: "",
    anchoPapel: "58mm",
    caracteresPorLinea: 32,
    juegoCaracteres: "PC850_MULTILINGUAL",
    mostrarLogo: false,
    logoBase64: null,
    logoNombre: null,
    nombreComercio: "DULCE REINO",
    subtitulo: "Ticket de Venta",
    pieTicket: "¡Gracias por su compra!",
    mostrarFechaTicket: true,
    lineasAntes: 0,
    lineasDespues: 2,
    corteAutomatico: true,
  });
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [probando, setProbando] = useState(false);
  const [estado, setEstado] = useState(null);
  const [mensaje, setMensaje] = useState(null);
  const [logoFile, setLogoFile] = useState(null);
  const [vistaPrevia, setVistaPrevia] = useState(null);

  // ==================== Carga inicial ====================
  useEffect(() => {
    async function cargar() {
      setCargando(true);
      try {
        const cfg = await configImpresoraGet();
        setConfig(cfg);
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
    setLogoFile(file);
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
    setLogoFile(null);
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
      setConfig(guardada);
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
      await configImpresoraProbar();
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

  // ==================== Vista previa del ticket ====================
  const anchoChars = config.anchoPapel === "80mm" ? 48 : config.caracteresPorLinea || 32;
  const anchoPx = config.anchoPapel === "80mm" ? 320 : 220; // simulación visual

  useEffect(() => {
    const itemsPrevio = [
      { nombre: "Producto de prueba 1", cantidad: 1, precioUnitario: 1000, subtotal: 1000 },
      { nombre: "Producto con nombre largo para probar ajuste de ancho de papel", cantidad: 2, precioUnitario: 500, subtotal: 1000 },
    ];
  }, []); // se renderiza directo abajo

  // ==================== Render ====================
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
          <div className={`mb-4 p-3 rounded-md text-sm font-medium ${
            estado.configurada
              ? "bg-emerald-50 border border-emerald-200 text-emerald-700"
              : "bg-amber-50 border border-amber-200 text-amber-700"
          }`}>
            {estado.configurada ? "✅ " : "⚠️ "}
            {estado.mensaje}
            {estado.activo ? "" : " (impresora deshabilitada)"}
          </div>
        )}

        {/* Mensajes */}
        {mensaje && (
          <div className={`mb-4 p-3 rounded-md text-sm font-medium ${
            mensaje.tipo === "exito"
              ? "bg-emerald-50 border border-emerald-200 text-emerald-700"
              : "bg-red-50 border border-red-200 text-red-700"
          }`}>
            {mensaje.tipo === "exito" ? "✅ " : "❌ "}
            {mensaje.texto}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Formulario */}
          <div className="lg:col-span-7 bg-white p-6 rounded-xl shadow border border-slate-200">
            <form onSubmit={guardar} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                    Estado de la impresora
                  </label>
                  <select
                    value={String(config.activo)}
                    onChange={(e) => cambiar("activo", e.target.value === "true")}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-[13px] bg-white focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="true">Activada</option>
                    <option value="false">Desactivada</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                    Tipo de impresora
                  </label>
                  <select
                    value={config.tipo}
                    onChange={(e) => cambiar("tipo", e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-[13px] bg-white focus:ring-2 focus:ring-blue-500"
                  >
                    {TIPOS.map((t) => (
                      <option key={t.valor} value={t.valor}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                    Interfaz de conexión
                  </label>
                  <input
                    type="text"
                    value={config.interfaz || ""}
                    onChange={(e) => cambiar("interfaz", e.target.value)}
                    placeholder="tcp://192.168.1.50:9100"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-[13px] bg-white focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Ejemplos: tcp://192.168.1.50:9100, /dev/usb/lp0, /dev/ttyS0
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                    Ancho de papel
                  </label>
                  <select
                    value={config.anchoPapel}
                    onChange={(e) => {
                      cambiar("anchoPapel", e.target.value);
                      if (e.target.value === "58mm") cambiar("caracteresPorLinea", 32);
                      if (e.target.value === "80mm") cambiar("caracteresPorLinea", 48);
                    }}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-[13px] bg-white focus:ring-2 focus:ring-blue-500"
                  >
                    {ANCHOS.map((a) => (
                      <option key={a.valor} value={a.valor}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                    Caracteres por línea
                  </label>
                  <input
                    type="number"
                    value={config.caracteresPorLinea || 32}
                    onChange={(e) => cambiar("caracteresPorLinea", Number(e.target.value) || 32)}
                    min="20"
                    max="80"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-[13px] bg-white focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                    Juego de caracteres
                  </label>
                  <select
                    value={config.juegoCaracteres}
                    onChange={(e) => cambiar("juegoCaracteres", e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-[13px] bg-white focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="PC850_MULTILINGUAL">PC850_MULTILINGUAL (acentos y ñ)</option>
                    <option value="PC858_EURO">PC858_EURO</option>
                    <option value="CP437">CP437 (EE. UU.)</option>
                  </select>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-4">
                <h3 className="text-xs font-bold text-slate-600 uppercase mb-3">Ticket</h3>

                <div className="flex items-center gap-2">
                  <input
                    id="mostrarLogo"
                    type="checkbox"
                    checked={config.mostrarLogo === true}
                    onChange={(e) => cambiar("mostrarLogo", e.target.checked)}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <label htmlFor="mostrarLogo" className="text-sm font-medium text-slate-700 cursor-pointer select-none">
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
                  <div className="mt-2 text-xs text-slate-500">
                    🖼️ {config.logoNombre}
                  </div>
                ) : null}

                {!config.mostrarLogo ? (
                  <div className="mb-2">
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                      Nombre del comercio
                    </label>
                    <input
                      type="text"
                      value={config.nombreComercio || ""}
                      onChange={(e) => cambiar("nombreComercio", e.target.value)}
                      placeholder="DULCE REINO"
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-[13px] bg-white focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                ) : (
                  <div className="mb-2">
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                      Subir logo
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={manejarLogo}
                      className="w-full text-sm text-slate-600 file:mr-2 file:py-1 file:px-2 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                    Subtítulo del ticket
                  </label>
                  <input
                    type="text"
                    value={config.subtitulo || ""}
                    onChange={(e) => cambiar("subtitulo", e.target.value)}
                    placeholder="Ticket de Venta"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-[13px] bg-white focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                      Pie del ticket
                    </label>
                    <input
                      type="text"
                      value={config.pieTicket || ""}
                      onChange={(e) => cambiar("pieTicket", e.target.value)}
                      placeholder="¡Gracias por su compra!"
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-[13px] bg-white focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div className="flex items-end gap-2">
                    <label className="text-xs font-bold text-slate-600 uppercase mb-0">
                      Mostrar fecha y hora
                    </label>
                    <input
                      type="checkbox"
                      checked={config.mostrarFechaTicket === true}
                      onChange={(e) => cambiar("mostrarFechaTicket", e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                      Líneas en blanco antes
                    </label>
                    <input
                      type="number"
                      value={config.lineasAntes || 0}
                      onChange={(e) => cambiar("lineasAntes", Number(e.target.value) || 0)}
                      min="0"
                      max="10"
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-[13px] bg-white focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                      Líneas en blanco después
                    </label>
                    <input
                      type="number"
                      value={config.lineasDespues || 2}
                      onChange={(e) => cambiar("lineasDespues", Number(e.target.value) || 0)}
                      min="0"
                      max="10"
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-[13px] bg-white focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    id="corteAutomatico"
                    type="checkbox"
                    checked={config.corteAutomatico === true}
                    onChange={(e) => cambiar("corteAutomatico", e.target.checked)}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <label htmlFor="corteAutomatico" className="text-sm font-medium text-slate-700 cursor-pointer select-none">
                    Corte automático al finalizar
                  </label>
                </div>
              </div>

              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  disabled={guardando || probando}
                  onClick={probar}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-[13px] font-medium py-2 rounded transition-colors flex items-center justify-center gap-2"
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
              </div>
            </form>
          </div>

          {/* Vista previa */}
          <div className="lg:col-span-5 bg-white p-6 rounded-xl shadow border border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold text-slate-600 uppercase">Vista previa del ticket</h3>
              <span className="text-[10px] text-slate-400">{config.anchoPapel}</span>
            </div>

            <div
              className={`border border-slate-300 rounded p-3 bg-white font-mono text-[11px] leading-tight ${
                config.anchoPapel === "80mm" ? "w-80" : "w-56"
              }`}
            >
              {/* Encabezado */}
              <div className="text-center mb-2">
                {config.mostrarLogo && config.logoBase64 ? (
                  <div className="inline-block border border-slate-400 mb-1">[LOGO]</div>
                ) : (
                  <div className="font-bold">{config.nombreComercio || "DULCE REINO"}</div>
                )}
                <div className="text-[10px]">{config.subtitulo || "Ticket de Venta"}</div>
                {config.mostrarFechaTicket && <div className="text-[9px]">03/12/2026 10:00</div>}
              </div>
              <div className="border-b border-slate-400 mb-2"></div>

              {/* Items */}
              <div className="mb-2">Producto de prueba 1</div>
              <div className="flex justify-between mb-1">
                <span>1 x $1.000,00</span>
                <span>$1.000,00</span>
              </div>
              <div className="mb-2">Producto con nombre largo para probar ajuste</div>
              <div className="flex justify-between mb-1">
                <span>2 x $500,00</span>
                <span>$1.000,00</span>
              </div>

              <div className="border-t border-slate-400 mt-2 mb-2"></div>
              <div className="font-bold flex justify-between">
                <span>TOTAL</span>
                <span>$2.000,00</span>
              </div>

              <div className="border-b border-slate-400 mt-2 mb-2"></div>
              <div className="flex justify-between text-[10px]">
                <span>Efectivo</span>
                <span>$2.000,00</span>
              </div>

              <div className="border-t border-slate-400 mt-2 mb-2"></div>
              <div className="text-center text-[10px]">{config.pieTicket || "¡Gracias por su compra!"}</div>
            </div>

            <p className="mt-3 text-[11px] text-slate-500">
              Esta es una simulación visual. El resultado real depende del
              ancho de papel y la impresora seleccionada.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
