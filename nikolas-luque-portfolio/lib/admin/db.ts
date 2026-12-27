import "server-only";
import { Pool } from "pg";

const globalForPg = globalThis as typeof globalThis & {
  nikolasPgPool?: Pool;
};

function createPool() {
  const required = [
    "PGHOST",
    "PGPORT",
    "PGDATABASE",
    "PGUSER",
    "PGPASSWORD",
  ] as const;

  for (const key of required) {
    if (!process.env[key]) {
      throw new Error(`Falta la variable de entorno ${key}`);
    }
  }

  return new Pool({
    host: process.env.PGHOST,
    port: Number(process.env.PGPORT),
    database: process.env.PGDATABASE,
    user: process.env.PGUSER,
    password: process.env.PGPASSWORD,
    max: 5,
    connectionTimeoutMillis: 5000,
  });
}

function getPool() {
  return (globalForPg.nikolasPgPool ??= createPool());
}

// La conexión se crea en la primera consulta, no al importar el archivo. Así el
// portafolio compila y se publica aunque el CRM todavía no tenga base de datos.
export const db = new Proxy({} as Pool, {
  get(_, key) {
    const pool = getPool();
    const value = Reflect.get(pool, key, pool);
    return typeof value === "function" ? value.bind(pool) : value;
  },
});
