import { env, pool, query } from "../config/db.js";
import { email, field, password } from "../utils/validators.js";
import bcrypt from "bcrypt";
try {
  const hash = await bcrypt.hash(
    password(env.ADMIN_PASSWORD, env.ADMIN_PASSWORD),
    12,
  );
  await query(
    "INSERT INTO users(name,email,phone,password_hash,role) VALUES(?,?,'',?,'admin')",
    [field(env.ADMIN_NAME, "Admin name"), email(env.ADMIN_EMAIL), hash],
  );
  console.log("Administrator created");
} catch (e) {
  console.error(
    e.publicStatus
      ? e.message
      : "Check database settings or existing email. " + e.code,
  );
  process.exitCode = 1;
} finally {
  await pool.end();
}
