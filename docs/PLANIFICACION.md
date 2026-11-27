# Planificación — POS Dulce Reino

> Documento vivo de hoja de ruta, estado y constancia del proyecto.
> Última revisión: 2026-11-27.

---

## 1. Estado actual (constancia de lo que hay)

Este es el punto de partida antes de la migración a MariaDB y facturación electrónica.

| Área | Estado | Detalle |
|------|--------|---------|
| Backend | Funcional | Express 5 (ESM), API REST en `/api/pos`, `/api/catalogo-maestro`, `/api/importar`. Puerto 4000. |
| Base de datos | Archivos JSON | Ventas por día en `backend/data/pos/ventas/YYYY-MM-DD.json`, contador de tickets, catálogo maestro en `catalogo-maestro.json`. No hay motor de base de datos real. |
| Frontend | Funcional | React 19 + Vite + Tailwind. Punto de venta (`PanelPOS`), admin de catálogo (`Admin`), modales de cobro, arqueo, historial. |
| Impresión | Funcional | Ticket térmico vía `node-thermal-printer` (USB/TCP/Serial). |
| Importación | Funcional | Importador de Excel con mapeo de columnas, reporte de cambios, backup automático del catálogo. |
| Usuarios / roles | ❌ Ausente | No hay login, ni admin, ni cajero. Cualquiera puede hacer todo. |
| Empresa / AFIP | ❌ Ausente | No hay CUIT, condición IVA, domicilio, ni configuración de facturación. |
| Facturación electrónica | ❌ Ausente | No hay WSAA, WSFEv1, CAE, PDF fiscal ni QR. |
| Servidor central | ❌ Ausente | Todo corre en una sola máquina local. |

---

## 2. Decisiones técnicas adoptadas

| Decisión | Motivo |
|----------|--------|
| **Motor de base de datos:** MariaDB local | Soporta varias cajas, transacciones seguras (una venta no se guarda a medias), respaldos fáciles con `mysqldump`, estándar y fácil de mantener. |
| **Arquitectura:** Servidor central + cajas clientes | Una máquina corre MariaDB + backend Node. Las otras cajas y la tablet se conectan por red local (LAN) al backend. Las cajas **no** acceden directamente a MariaDB; hablan con el backend. |
| **ORM:** Por definir (candidato: Prisma) | Capa que traduce código JavaScript a SQL, para no escribir consultas a mano. Similar en concepto a mongoose (definís un esquema y usás un cliente tipado). |
| **Red:** WiFi con router, IP fija para el servidor | El servidor debe tener IP fija en la LAN (ej. `192.168.1.10`) para que las cajas siempre sepan dónde encontrarlo. Puerto 3306 solo accesible desde las cajas locales, no desde internet. |
| **Caja ocasional / tablet:** Cliente más | Se conecta igual al servidor cuando está presente. Si se va, no afecta a las otras cajas. |

---

## 3. Hoja de ruta por fases

Cada fase tiene objetivo, entregable y definición de "hecho" (criterio para darla por terminada).

### Fase 0 — Cimientos e infraestructura
**Objetivo:** Tener un servidor central con MariaDB que las cajas puedan alcanzar por red.

- Instalar MariaDB en la máquina servidor (IP fija, puerto 3306).
- Crear base de datos `pos_dulce_reino`.
- Conectar backend Node a MariaDB (reemplazar lecturas/escrituras de JSON).
- Configurar frontend en cada caja para apuntar al servidor (`http://<ip-servidor>:4000`).
- Script `start.sh` actualizado para levantar backend y frontend con variables de red.
- Backup básico con `mysqldump` automatizado.
- Documentar red: IP de cada caja, contraseñas, ubicación del servidor.

**Entregable:** Dos cajas (o caja + tablet) abren el POS y ven la misma base de datos vacía.

**Definición de hecho:** Desde cualquier caja, al abrir el navegador, se carga el POS y el backend responde conectado a MariaDB.

---

### Fase 1 — Migración de datos (JSON → MariaDB)
**Objetivo:** Traer el catálogo y las ventas actuales al nuevo motor sin perder historia.

- Diseñar esquema SQL: `empresas`, `usuarios`, `productos`, `ventas`, `venta_items`, `clientes`, `puntos_venta`, `comprobantes`.
- Script de migración: leer `catalogo-maestro.json` y archivos de ventas del día, insertar en MariaDB.
- CRUD de productos desde el Admin (crear, editar, desactivar).
- Mantener archivos JSON como respaldo temporal hasta verificar la migración.

**Entregable:** Catálogo y ventas históricas viven en MariaDB. El admin puede editar productos y se guarda en la base.

**Definición de hecho:** Un producto creado en el Admin se puede ver desde el punto de venta, y su stock se descuenta al vender.

---

### Fase 2 — Usuarios, roles y empresa
**Objetivo:** Saber quién opera y bajo qué CUIT se factura (pre-requisito obligatorio para AFIP).

- Login y roles: `admin` (configura todo) y `cajero` (solo vende y cierra caja).
- Configuración de empresa: CUIT, razón social, domicilio, inicio de actividades, condición IVA (Responsable Inscripto / Monotributo / Consumidor Final).
- Puntos de venta: cada caja puede ser un punto de venta de AFIP (ej. 0001, 0002).
- Middleware de permisos: rutas de administración solo accesibles para `admin`.

**Entregable:** Hay un login. Un cajero no puede entrar a configurar empresa ni ver reportes de otro usuario.

**Definición de hecho:** Al iniciar sesión como cajero, el menú de administración está oculto.

---

### Fase 3 — Ventas y caja operativa (corazón del local)
**Objetivo:** Que el día a día funcione igual o mejor que hoy, pero con base de datos central.

- Venta con items y stock: agregar productos, cantidades, descuentos, stock se descuenta automáticamente.
- Ticket secuencial por punto de venta (`T-00001`, `T-00002`... independiente por caja).
- Métodos de pago: efectivo, tarjeta, débito, mezcla.
- Cierre de caja / arqueo: total vendido, efectivo esperado vs declarado, diferencia.
- Historial de ventas: buscar por fecha, ver detalle, reimprimir ticket.
- Impresión térmica: mantener ticket de papel existente.

**Entregable:** Una venta completa se guarda en MariaDB, se imprime ticket y se puede ver en el historial desde cualquier caja.

**Definición de hecho:** Dos cajas venden al mismo tiempo, los números de ticket no se repiten, y el arqueo de cada caja cierra correctamente.

---

### Fase 4 — Facturación electrónica AFIP (valor agregado para Argentina)
**Objetivo:** Emitir comprobantes fiscales válidos (Factura A, B, C) con CAE y QR.

- Servicio WSAA: autenticación con AFIP usando certificado digital. Devuelve Token + Sign.
- Servicio WSFEv1: solicitar CAE (`FECAESolicitar`) para cada comprobante.
- Modelo Comprobante: tipo (1=A, 6=B, 11=C), punto de venta, número, CAE, vencimiento, estado (pendiente / autorizado / rechazado).
- Factura A / B / C según condición IVA del cliente.
- PDF de factura: generar PDF con CAE, QR y datos del comercio.
- Cola de reintentos: si AFIP no responde, la venta queda "pendiente de facturación" y se reintenta automáticamente.
- Homologación: probar en entorno de prueba de AFIP antes de facturar de verdad.

**Entregable:** En entorno de homologación de AFIP, se emite una Factura B con CAE válido y se descarga el PDF.

**Definición de hecho:** Se puede emitir una factura electrónica de prueba con CAE autorizado.

---

### Fase 5 — Reportes fiscales y cierre contable
**Objetivo:** Tener los números listos para la declaración jurada de AFIP.

- IVA vendido: resumen de IVA acreditado y debitado por período.
- Reporte diario / semanal / mensual: ventas totales, por método de pago, por vendedor.
- Exportación a Excel para contabilidad.
- Dashboard simple en admin: totales del día y alertas (stock bajo, comprobantes pendientes).

**Entregable:** El contador puede exportar un Excel con las ventas del mes y el IVA liquidado.

---

### Fase 6 — Caja ocasional y contingencia (futuro)
**Objetivo:** Que una tercera caja o tablet se sume sin romper nada.

- Tablet como caja más (interfaz optimizada para pantalla táctil).
- Modo contingencia (opcional): si se cae el WiFi, registrar ventas localmente y subirlas cuando vuelva la red.

---

## 4. Matriz de constancia

Actualizar este cuadro cada semana o al terminar una fase.

| Fase | Planificado | Hecho | Pendiente | Mejoras / notas |
|------|-------------|-------|-----------|-----------------|
| Fase 0 — Infraestructura | ✅ | 🔄 | ⬜ | Servidor MariaDB, IP fija, red LAN |
| Fase 1 — Migración JSON → MariaDB | ✅ | ⬜ | ⬜ | Esquema SQL, script de migración |
| Fase 2 — Usuarios, roles, empresa | ✅ | ⬜ | ⬜ | Login, CUIT, condición IVA, puntos de venta |
| Fase 3 — Ventas y caja operativa | ✅ | ⬜ | ⬜ | Stock, tickets, pagos, arqueo, historial |
| Fase 4 — Facturación electrónica AFIP | ✅ | ⬜ | ⬜ | WSAA, WSFEv1, CAE, PDF, QR, homologación |
| Fase 5 — Reportes fiscales | ✅ | ⬜ | ⬜ | IVA vendido, exportación Excel |
| Fase 6 — Caja ocasional / contingencia | ✅ | ⬜ | ⬜ | Tablet, modo offline |

**Leyenda:** ✅ Planificado = definido en este documento | ⬜ Hecho = implementado y probado | ⬜ Pendiente = por hacer

---

## 5. Riesgos conocidos y mitigaciones

| Riesgo | Mitigación |
|--------|------------|
| Se corta el WiFi y las cajas clientes dejan de funcionar | Fase 0 asume modo "sin red, no se factura". La tablet/caja ocasional opera como cliente más. Si es crítico, llevar cable de red al menos a la caja principal. |
| AFIP está caído y no entrega CAE | Cola de reintentos: la venta se guarda como "pendiente" y se reintenta automáticamente cada X minutos. |
| Perder datos al migrar de JSON a MariaDB | Hacer backup completo de `backend/data/` antes de migrar. No borrar JSON hasta validar que todo apareció en MariaDB. |
| No tener certificado digital de AFIP todavía | Fase 4 se ejecuta primero en homologación (entorno de prueba). No se factura de éxito hasta pasar homologación. |

---

## 6. Decisión sobre impresión térmica en caja

**Requisito:** La caja (cliente) debe imprimir el ticket en su impresora térmica USB local, no el servidor.

**Restricción clave:** Un navegador web **no tiene acceso directo a puertos USB** por seguridad. No se puede imprimir directo desde React/JS a una impresora USB sin un intermediario.

| Opción | Descripción | Complejidad | ¿Para ahora? |
|--------|-------------|-------------|--------------|
| Middleware local en cada caja | Servicio pequeño (Node/Python) expuesto en `localhost:XXXX` que recibe el ticket por HTTP e imprime por USB con `node-thermal-printer` o similar. | Media | ✅ Recomendada para Fase 0/1 |
| Electron en cada caja | App de escritorio con acceso directo a USB y `node-thermal-printer`. | Media-alta | ⏳ Fase 6 o posterior |
| Impresora de red/WiFi | La impresora se conecta a la red y el servidor imprime por TCP/IP. | Baja (hardware) | ⏳ Si cambian de impresora |
| `window.print()` del navegador | Genera ticket en HTML y envía a impresora default del SO. | Baja | ⚠️ Poco control sobre ancho/corte térmico |

**Recomendación:** Empezar con navegador + middleware local en la caja para impresión USB. Así no necesitás Electron todavía, y cada caja imprime su propio ticket. El servidor solo guarda la venta y coordina.

---

## 7. Cómo llevar constancia en el día a día

Dado que es un proyecto que crece, se recomiendan estos hábitos simples:

1. **`CHANGELOG.md` en la raíz:** anotar cada cambio terminado (ej. `2026-12-01: Backend conectado a MariaDB, lectura de productos probada`).
2. **Commits descriptivos:** usar convenciones como `feat:`, `fix:`, `docs:`, `refactor:`. Ejemplo: `feat(db): esquema productos y ventas en MariaDB`.
3. **Tags por hito:** al terminar una fase, crear tag en Git: `git tag v0.1.0-fase0-infraestructura`.
4. **Tablero simple:** GitHub Projects, Trello o una carpeta `docs/tareas/` con un archivo `.md` por fase.
5. **No mezclar planificación con código:** si surge una idea nueva mientras programás, escribirla en este documento bajo "Mejoras" y seguir con la fase actual.

---

## 7. Siguiente paso concreto (esta semana)

No escribir código de funcionalidad todavía. Esta semana solo:

1. Instalar MariaDB en la máquina que será servidor.
2. Probar conectividad desde otra caja/tablet al servidor por IP local (puerto 3306).
3. Definir qué máquina es el servidor y si tiene IP fija en el router.
4. Revisar este documento y ajustarlo a tu realidad.

Cuando esté listo, se pasa a la **Fase 0** (backend conectado a MariaDB).

---

> Nota legal breve: este documento es una planificación interna del proyecto y no constituye asesoramiento legal ni contable. Para facturación electrónica ante AFIP, consultá con un contador o asesor fiscal sobre claves fiscales, certificados digitales y regímenes de inscripción.