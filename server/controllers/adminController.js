import { query, transaction } from "../config/db.js";
import { check, exists, field, id } from "../utils/validators.js";
import { history } from "../models/activityModel.js";
import { claims, decide, pendingCount } from "../models/claimModel.js";
import { list } from "../models/itemModel.js";
import { columns } from "../models/userModel.js";
import { directory } from "../utils/fileUtils.js";
import { close } from "../services/reportService.js";
import { log } from "../services/activityService.js";
export async function stats(req, res) {
  return (
    await query(`SELECT COUNT(*) users,COUNT(IF(role='student',1,NULL)) students,COUNT(IF(role='staff',1,NULL)) staff,
(SELECT COUNT(*) FROM items WHERE item_type='lost' AND deleted_at IS NULL) lost,
(SELECT COUNT(*) FROM items WHERE item_type='found' AND deleted_at IS NULL) found,
${pendingCount} pending,
(SELECT COUNT(*) FROM claims WHERE claim_status='approved') approved,
(SELECT COUNT(returned_at) FROM items) returned FROM users`)
  )[0];
}
export async function charts(req, res) {
  return {
    "Lost vs found": await query(
      "SELECT item_type name,COUNT(*) total FROM items WHERE deleted_at IS NULL GROUP BY item_type",
    ),
    "Reports by category": await query(
      "SELECT category_name name,COUNT(*) total FROM categories JOIN items USING(category_id) WHERE deleted_at IS NULL GROUP BY category_name",
    ),
    "Monthly activity": await query(
      "SELECT DATE_FORMAT(created_at,'%Y-%m') name,COUNT(*) total FROM items WHERE deleted_at IS NULL GROUP BY 1 ORDER BY 1",
    ),
    "Claim decisions": await query(
      "SELECT claim_status name,COUNT(*) total FROM claims GROUP BY claim_status",
    ),
  };
}
export async function users(req, res) {
  const { q = "", role = "", account_status = "", page = 1 } = req.query;
  const where =
    " FROM users WHERE (email LIKE ? OR name LIKE ?) AND (?='' OR role=?) AND (?='' OR account_status=?)";
  const args = [
    "%" + q + "%",
    "%" + q + "%",
    role,
    role,
    account_status,
    account_status,
  ];
  return {
    rows: await query(
      "SELECT " +
        columns +
        where +
        " ORDER BY user_id DESC LIMIT 12 OFFSET " +
        (id(page) - 1) * 12,
      args,
    ),
    total: (await query("SELECT COUNT(*) total" + where, args))[0].total,
  };
}
export async function status(req, res) {
  const b = req.body || {};
  const uid = req.user?.user_id ?? null;
  const key = id(req.params.id ?? req.params.itemId);
  check(
    ["active", "inactive"].includes(b.account_status),
    "Invalid account status",
  );
  await transaction(async (q) => {
    check(
      (
        await q(
          "UPDATE users SET account_status=?,session_version=session_version+1 WHERE user_id=? AND role<>'admin'",
          [b.account_status, key],
        )
      ).affectedRows,
      "Only ordinary accounts can be changed",
      403,
    );
    await log(q, uid, "Account " + b.account_status, "user", key);
  });
}
export async function items(req, res) {
  const uid = req.user?.user_id ?? null;
  return list(query, uid, req.query, "1", [], true);
}
export async function finish(req, res) {
  const uid = req.user?.user_id ?? null;
  const key = id(req.params.id ?? req.params.itemId);
  return close(uid, key, false, true);
}
export async function all(req, res) {
  return claims(query);
}
export async function detail(req, res) {
  const key = id(req.params.id ?? req.params.itemId);
  return exists((await claims(query, null, key))[0]);
}
export async function evidence(req, res) {
  const key = id(req.params.id ?? req.params.itemId);
  if (req.user.role === "coordinator")
    exists((await claims(query, null, key, req.user.user_id))[0]);
  const file = exists(
    (await query("SELECT proof_image FROM claims WHERE claim_id=?", [key]))[0]
      ?.proof_image,
  );
  check(/^[a-f0-9-]{36}\.webp$/.test(file), "Unavailable", 404);
  res.set("Cache-Control", "private, no-store");
  await new Promise((resolve, reject) =>
    res.sendFile(file, { root: directory("claims") }, (err) =>
      err ? reject(err) : resolve(),
    ),
  );
}
export async function approve(req, res) {
  const uid = req.user?.user_id ?? null;
  const key = id(req.params.id ?? req.params.itemId);
  return transaction((q) => decide(q, uid, key, true, req.body || {}));
}
export async function reject(req, res) {
  const b = req.body || {};
  const uid = req.user?.user_id ?? null;
  const key = id(req.params.id ?? req.params.itemId);
  return transaction((q) => decide(q, uid, key, false, b));
}
export async function logs(req, res) {
  return history(query);
}
