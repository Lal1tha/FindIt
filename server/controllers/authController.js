import { query, transaction } from "../config/db.js";
import { check, exists, field, id } from "../utils/validators.js";
import bcrypt from "bcrypt";
import { token } from "../middleware/csrfMiddleware.js";
import { email, password, profile } from "../utils/validators.js";
import { getUser } from "../models/userModel.js";
const sessionAction = (req, key) =>
  new Promise((resolve, reject) =>
    req.session[key]((err) => (err ? reject(err) : resolve())),
  );
export async function csrfToken(req, res) {
  return { token: token(req) };
}
export async function current(req, res) {
  return req.user || null;
}
export async function register(req, res) {
  const b = req.body || {};
  check(["student", "staff"].includes(b.role), "Choose student or staff");
  const [name, phone] = profile(b);
  const result = await query(
    "INSERT INTO users(name,phone,email,role,password_hash) VALUES(?,?,?,?,?)",
    [
      name,
      phone,
      email(b.email),
      b.role,
      await bcrypt.hash(password(b.password, b.confirmPassword), 12),
    ],
  );
  return getUser(query, result.insertId);
}
export async function login(req, res) {
  const b = req.body || {};
  const [user] = await query("SELECT * FROM users WHERE email=?", [
    email(b.email),
  ]);
  check(
    typeof b.password === "string" &&
      Buffer.byteLength(b.password) <= 72 &&
      user &&
      (await bcrypt.compare(b.password, user.password_hash)),
    "Invalid email or password",
    401,
  );
  check(
    user.account_status === "active",
    "Account disabled. Contact an administrator.",
    403,
  );
  await sessionAction(req, "regenerate");
  req.session.uid = user.user_id;
  req.session.version = user.session_version;
  return getUser(query, user.user_id);
}
export async function logout(req, res) {
  await sessionAction(req, "destroy");
  res.clearCookie("findit.sid");
}
