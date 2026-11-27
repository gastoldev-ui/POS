# AGENTE.md — Contexto de arranque rápido

> Este archivo le dice a cualquier agente (o a vos mismo) dónde arrancar si la conversación se corta, se cierra la sesión o cambia de contexto.
> Lee esto primero antes de tocar código.

---

## 1. Qué es este proyecto

**POS Dulce Reino** — Punto de venta para comercio minorista en Argentina.
- Repo: `github.com/gastoldev-ui/POS`
- Rama principal: `main`
- Ubicación local: `/home/Damian/proyectos/POS`

---

## 2. Stack actual (lo que hay hoy)

| Capa | Tecnología | Detalle |
|------|-----------|---------|
| Backend | Node.js + Express 5 (ESM) | `backend/index.js`, puerto 4000, rutas en `backend/src/routes/` |
| Base de datos | Archivos JSON (temporal) | `backend/data/pos/` (ventas por día, contador, catálogo maestro) |
| Frontend | React 19 + Vite + Tailwind | `frontend/src/`, `PanelPOS.jsx` (venta), `Admin.jsx` (catálogo) |
| Impresión | `node-thermal-printer` | USB / TCP / Serial |
| Importación | Excel (`xlsx`) | Mapeo de columnas, backup automático |
| Servidor de archivos | Estático `/img` | Imágenes de productos en `backend/data/pos/img/productos/` |

**No hay todavía:** MariaDB, usuarios/roles, login, CUIT, AFIP, facturación electrónica, mongoose.

---

## 3. Arquitectura objetivo (en planificación)

- **Servidor central:** una máquina con MariaDB (puerto 3306) + backend Node.
- **Cajas clientes:** se conectan al backend por red LAN (IP fija del servidor).
- **Tablet / caja ocasional:** cliente más, se conecta igual al servidor.
- **Red:** WiFi con router; el servidor debe tener IP fija (ej. `192.168.1.10`).
- **Puerto backend:** 4000. Puerto MariaDB: 3306 (solo LAN, no internet).

---

## 4. Dónde está cada cosa importante

```
docs/PLANIFICACION.md   -> Hoja de ruta completa (6 fases, matriz de constancia, riesgos)
CHANGELOG.md            -> Registro de cambios del proyecto
backend/index.js        -> Punto de entrada del backend (Express)
backend/src/routes/     -> Rutas API (pos, catalogo-maestro, importar)
backend/src/services/   -> Lógica de negocio (posService, contadorService, catalogoMaestroService, etc.)
backend/data/pos/       -> Datos JSON actuales (VENTAS, CATÁLOGO, CONTADOR) — NO BORRAR SIN BACKUP
frontend/src/           -> React + Vite
frontend/src/components/PanelPOS.jsx  -> Punto de venta principal
frontend/src/pages/Admin.jsx          -> Admin de catálogo
start.sh                -> Levanta backend y frontend (pnpm dev en ambos)
dump.sh                 -> Genera dump-pos.txt del proyecto
```

---

## 5. Estado actual de las fases (según docs/PLANIFICACION.md)

| Fase | Estado | Qué falta |
|------|--------|-----------|
| Fase 0 — Infraestructura | ⬜ Planificado | Instalar MariaDB, conectar backend y frontend por red |
| Fase 1 — Migración JSON → MariaDB | ⬜ Planificado | Esquema SQL, script de migración |
| Fase 2 — Usuarios, roles, empresa | ⬜ Planificado | Login, CUIT, condición IVA, puntos de venta |
| Fase 3 — Ventas operativa | ⬜ Planificado | Stock, tickets, pagos, arqueo |
| Fase 4 — Facturación electrónica AFIP | ⬜ Planificado | WSAA, WSFEv1, CAE, PDF, QR, homologación |
| Fase 5 — Reportes fiscales | ⬜ Planificado | IVA vendido, exportación Excel |
| Fase 6 — Caja ocasional / contingencia | ⬜ Planificado | Tablet, modo offline |

**Estamos al inicio: antes de la Fase 0.**

---

## 6. Cómo levantar el entorno

Desde la raíz del proyecto:

```bash
# Verificar que exista node_modules en ambos
ls backend/node_modules >/dev/null 2>&1 || (cd backend && pnpm install)
ls frontend/node_modules >/dev/null 2>&1 || (cd frontend && pnpm install)

# Levantar todo
./start.sh
```

Esto lanza:
- Backend: `http://localhost:4000`
- Frontend: `http://localhost:5173`

Cuando se pase a Fase 0, el backend apuntará a MariaDB y el frontend a la IP del servidor.

---

## 7. Comandos útiles

```bash
# Estado de git
git status --short
git log --oneline -10

# Instalar dependencias (si faltan)
cd backend && pnpm install
cd frontend && pnpm install

# Ejecutar en desarrollo
./start.sh

# Ver dumps anteriores (documentación generada del proyecto)
cat dump-pos.txt | head -100
```

---

## 8. Reglas de oro (no romper nada)

1. **Nunca subas `.env`, `.env.local`, ni secretos.** Están en `.gitignore`.
2. **Nunca borres `backend/data/` sin backup.** Ahí están las ventas y el catálogo en JSON.
3. **Nunca subas `dump-*.txt` a GitHub.** Están en `.gitignore`.
4. **Si vas a migrar a MariaDB, haz backup completo de `backend/data/` primero.**
5. **Los commits deben ser descriptivos:** `feat:`, `fix:`, `docs:`, `refactor:`, `chore:`.
6. **Cada fase terminada → crear tag en Git:** `git tag v0.1.0-fase0-infraestructura`.

---

## 9. Próximos pasos inmediatos (esta semana)

1. Instalar MariaDB en la máquina servidor.
2. Probar conectividad desde otra caja/tablet al servidor por IP local (puerto 3306).
3. Definir qué máquina es el servidor y si tiene IP fija en el router.
4. Revisar `docs/PLANIFICACION.md` y ajustar a tu realidad.

Cuando esté listo, se pasa a la **Fase 0** (backend conectado a MariaDB).

---

## Impresión térmica en cajas (nota importante)

- El navegador **no imprime directo a USB** por seguridad.
- Si la caja debe imprimir su propio ticket por USB local, se necesita un **middleware local** en cada caja (pequeño servicio HTTP en `localhost` que reciba el ticket e imprima con `node-thermal-printer`).
- Alternativa para después: Electron en cada caja, que tiene acceso directo a Node.js y USB.
- No resolver esto en la Fase 0; asumí que el servidor imprime o que se agrega middleware en Fase 1.

---

## 10. Si se corta la conversación o cambiás de agente

Leé este archivo (`docs/AGENTE.md`) y luego `docs/PLANIFICACION.md`. Con eso tenés suficiente contexto para continuar sin perder el hilo.

Si necesitás ayuda para escribir código, decime en qué fase estamos y te ayudo con el siguiente paso.
