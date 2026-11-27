// backend/src/db.js
// Conexión a MariaDB (Fase 0)
import mysql from "mysql2/promise";
import dotenv from "dotenv";

dotenv.config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || "pos_user",
  password: process.env.DB_PASSWORD || "pos_password_123",
  database: process.env.DB_NAME || "pos_dulce_reino",
  connectionLimit: 10,
});

// Prueba de conexión al arrancar
pool
  .getConnection()
  .then((conn) => {
    console.log(
      "✅ Conectado a MariaDB:",
      process.env.DB_NAME || "pos_dulce_reino"
    );
    conn.release();
  })
  .catch((err) => {
    console.error("❌ No se pudo conectar a MariaDB:", err.message);
  });

export default pool;
