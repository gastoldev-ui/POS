# Changelog — POS Dulce Reino

Todos los cambios notables de este proyecto se documentan en este archivo.

El formato está basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.0.0/),
y este proyecto adhiere a [Semantic Versioning](https://semver.org/lang/es/).

## [Unreleased]

### Planificado
- docs: agregar hoja de ruta y planificación del proyecto (`docs/PLANIFICACION.md`)
- Fase 0: instalar MariaDB en servidor, conectar backend y frontend por red LAN
- Fase 1: migrar datos de JSON a MariaDB
- Fase 2: usuarios, roles y configuración de empresa (CUIT, condición IVA)
- Fase 3: ventas operativa con cierre de caja
- Fase 4: facturación electrónica AFIP (WSAA, WSFEv1, CAE, PDF, QR)
- Fase 5: reportes fiscales (IVA vendido, exportación Excel)
- Fase 6: caja ocasional / tablet y contingencia offline

### Cambiado
- Nada aún (inicio de registro de cambios)

### Pendiente
- Definir ORM (candidato: Prisma) para acceso a MariaDB
- Script de migración JSON → MariaDB
- Middleware de impresión térmica local en cada caja (USB)

### En curso
- Fase 0: Instalar MariaDB, conectar backend y frontend por red LAN

### Decidido
- Impresión térmica: la caja imprime su propio ticket por USB local mediante middleware local (no directo desde el navegador). Electron se deja como opción para Fase 6.

## [v0.0.0] - 2026-11-27

### Agregado
- Registro inicial de planificación (`docs/PLANIFICACION.md`)
- Este archivo `CHANGELOG.md`

---

## Cómo usar este archivo

Cada vez que termines una tarea o una fase:

1. Agregá una entrada bajo `[Unreleased]` con el tipo de cambio (`Agregado`, `Cambiado`, `Corregido`, `Eliminado`, `Seguridad`, `Planificado`).
2. Cuando se publique una versión o se termine una fase, mové esas entradas a una nueva sección con versión y fecha (ej. `## [v0.1.0] - 2026-12-01`).
3. Nunca borres entradas viejas; solo las movés a la versión correspondiente.
