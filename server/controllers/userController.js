import { query, transaction } from "../config/db.js";
import { check, exists, field, id } from "../utils/validators.js";
import bcrypt from "bcrypt";
import { profile, password } from "../utils/validators.js";
import { save, remove } from "../utils/fileUtils.js";
import { getUser } from "../models/userModel.js";
import { stats } from "../models/itemModel.js";
export async function details(req, res) {
  return req.user;
}
export async function update(req, res) {
  const b = req.body || {};
  const uid = req.user?.user_id ?? null;
  await query("UPDATE users SET name=?,phone=? WHERE user_id=?", [
    ...profile(b),
    uid,
  ]);
  return getUser(query, uid);
}
export async function avatar(req, res) {
  const uid = req.user?.user_id ?? null;
  check(req.image, "Choose an avatar");
  const old = await save("avatars", req.image, (name) =>
    transaction(async (q) => {
      const [row] = await q(
        "SELECT avatar FROM users WHERE user_id=? FOR UPDATE",
        [uid],
      );
      await q("UPDATE users SET avatar=? WHERE user_id=?", [name, uid]);
      return row.avatar;
    }),
  );
  await remove("avatars", old);
  return getUser(query, uid);
}
export async function change(req, res) {
  const b = req.body || {};
  const uid = req.user?.user_id ?? null;
  const [row] = await query("SELECT password_hash FROM users WHERE user_id=?", [
    uid,
  ]);
  check(
    typeof b.currentPassword === "string" &&
      (await bcrypt.compare(b.currentPassword, row.password_hash)),
    "Check current password",
    403,
  );
  if (req.user.role === "coordinator")
    check(
      b.password !== b.currentPassword &&
        typeof b.password === "string" &&
        b.password.length >= 12 &&
        /[A-Z]/.test(b.password) &&
        /[a-z]/.test(b.password),
      "Use a new password of 12+ characters with uppercase, lowercase and digits",
    );
  const hash = await bcrypt.hash(password(b.password, b.confirmPassword), 12);
  check(
    (
      await query(
        "UPDATE users SET must_change_password=0,password_hash=?,session_version=session_version+1 WHERE user_id=? AND password_hash=?",
        [hash, uid, row.password_hash],
      )
    ).affectedRows,
    "Please sign in again",
    401,
  );
  req.session.version++;
  return getUser(query, uid);
}
export async function dashboard(req, res) {
  const uid = req.user?.user_id ?? null;
  return {
    ...(await stats(query, uid)),
    ...(
      await query(
        `SELECT
COUNT(IF(i.item_type='lost',1,NULL)) my_lost, COUNT(IF(i.item_type='found',1,NULL)) my_found,
COUNT(IF(d.custody_status='awaiting_deposit' AND i.status<>'closed',1,NULL)) awaiting,
COUNT(d.deposited_at) deposited,
(SELECT COUNT(*) FROM item_collections WHERE claimant_id=? AND collection_status='ready') ready,
(SELECT COUNT(*) FROM claims k JOIN items r ON r.item_id=k.item_id WHERE k.user_id=? AND k.claim_status='approved' AND r.returned_at IS NOT NULL) collected
FROM items i LEFT JOIN item_custody d ON d.item_id=i.item_id WHERE i.user_id=? AND i.deleted_at IS NULL`,
        [uid, uid, uid],
      )
    )[0],
    ...(
      await query(
        "SELECT COUNT(IF(claim_status='pending',1,NULL)) pending,COUNT(IF(claim_status='approved',1,NULL)) approved,(SELECT COUNT(*) FROM matches m JOIN items i ON i.item_id=m.lost_item_id JOIN items f ON f.item_id=m.found_item_id WHERE i.status IN ('active','matched') AND f.status IN ('active','matched') AND ? IN (i.user_id,f.user_id)) AS suggestions FROM claims WHERE user_id=?",
        [uid, uid],
      )
    )[0],
  };
}
