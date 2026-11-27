#!/usr/bin/env bash
# Backup diario de MariaDB (Fase 0)
set -euo pipefail

BACKUP_DIR="$HOME/pos_backups"
mkdir -p "$BACKUP_DIR"

FECHA=$(date +"%Y%m%d_%H%M%S")
ARCHIVO="$BACKUP_DIR/pos_dulce_reino_${FECHA}.sql"

mysqldump -u pos_user -ppos_password_123 pos_dulce_reino > "$ARCHIVO"

echo "✅ Backup creado: $ARCHIVO"

# Mantener solo los últimos 7 backups
ls -t "$BACKUP_DIR"/*.sql | tail -n +8 | xargs -r rm --
