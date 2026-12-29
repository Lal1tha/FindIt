import { query, transaction } from "../config/db.js";
import { check, exists, field, id } from "../utils/validators.js";
import { suggestions } from "../models/matchModel.js";
export async function mine(req, res) {
  const uid = req.user?.user_id ?? null;
  return suggestions(query, uid);
}
export async function byItem(req, res) {
  const uid = req.user?.user_id ?? null;
  const key = id(req.params.id ?? req.params.itemId);
  return suggestions(query, uid, key);
}
