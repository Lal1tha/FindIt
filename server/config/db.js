import "dotenv/config";
import mysql from "mysql2/promise";
import { readFileSync } from "node:fs";
export const env = process.env;
for (const key of [
  "DB_HOST",
  "DB_NAME",
  "DB_USER",
  "DB_PASSWORD",
  "CLIENT_URL",
  "SESSION_SECRET",
]) {
  if (!env[key] || (key === "SESSION_SECRET" && env[key].length < 32)) {
    console.error(
      "Check " + key + " in server/.env (secret needs 32+ characters)",
    );
    process.exit(1);
  }
}
let serverPublicKey;
if (env.DB_PUBLIC_KEY) {
  try {
    serverPublicKey = readFileSync(env.DB_PUBLIC_KEY);
  } catch {
    console.error(
      "Check DB_PUBLIC_KEY in server/.env. Use the path to public_key.pem.",
    );
    process.exit(1);
  }
}
export const options = {
  serverPublicKey,
  host: env.DB_HOST,
  port: +env.DB_PORT || 3306,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
};
export const pool = mysql.createPool({
  ...options,
  dateStrings: true,
  connectionLimit: 10,
});
pool.on("connection", (c) => c.query("SET time_zone='+00:00'"));
export const query = (sql, args = []) =>
  pool.execute(sql, args).then(([rows]) => rows);
export async function transaction(work) {
  const c = await pool.getConnection();
  const run = (sql, args = []) => c.execute(sql, args).then(([rows]) => rows);
  try {
    await c.beginTransaction();
    // Serialize report graph changes on one stable category row for this small campus.
    await run(
      "SELECT category_id FROM categories ORDER BY category_id LIMIT 1 FOR UPDATE",
    );
    const result = await work(run);
    await c.commit();
    return result;
  } catch (error) {
    await c.rollback();
    throw error;
  } finally {
    c.release();
  }
}
