import { query, transaction } from "../config/db.js";
import { check, exists, field, id } from "../utils/validators.js";
import { list, stats, physical, source } from "../models/itemModel.js";
import { report, close } from "../services/reportService.js";
export async function search(req, res) {
  const uid = req.user?.user_id ?? null;
  return list(query, uid, req.query, "1", [], true);
}
export async function recent(req, res) {
  const uid = req.user?.user_id ?? null;
  return (await list(query, uid, { limit: 6 }, "1", [], true)).rows;
}
export async function totals(req, res) {
  return stats(query);
}
export async function mine(req, res) {
  const uid = req.user?.user_id ?? null;
  return query(
    "SELECT " +
      physical +
      ",i.*,c.category_name,1 AS mine,(SELECT COUNT(*) FROM claims k WHERE k.item_id=i.item_id OR k.lost_item_id=i.item_id) AS claim_count,(SELECT COUNT(*) FROM claims k JOIN items f ON f.item_id=k.item_id WHERE (k.item_id=i.item_id OR k.lost_item_id=i.item_id) AND (k.claim_status='approved' OR (k.claim_status='pending' AND f.status IN ('active','matched')))) AS locked,EXISTS(SELECT 1 FROM favourites f WHERE f.item_id=i.item_id AND f.user_id=i.user_id) AS saved " +
      source +
      " WHERE i.user_id=? AND i.deleted_at IS NULL ORDER BY i.item_id DESC",
    [uid],
  );
}
export async function detail(req, res) {
  const uid = req.user?.user_id ?? null;
  const key = id(req.params.id ?? req.params.itemId);
  return exists((await list(query, uid, {}, "i.item_id=?", [key]))[0]);
}
export async function create(req, res) {
  return report(req, null);
}
export async function edit(req, res) {
  const key = id(req.params.id ?? req.params.itemId);
  return report(req, key);
}
export async function finish(req, res) {
  const uid = req.user?.user_id ?? null;
  const key = id(req.params.id ?? req.params.itemId);
  return close(uid, key);
}
export async function archive(req, res) {
  const uid = req.user?.user_id ?? null;
  const key = id(req.params.id ?? req.params.itemId);
  return close(uid, key, true);
}
