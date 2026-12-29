import { query, transaction } from "../config/db.js";
import { check, exists, field, id } from "../utils/validators.js";
import { favourites } from "../models/favouriteModel.js";
export async function all(req, res) {
  const uid = req.user?.user_id ?? null;
  return favourites(query, uid);
}
export async function add(req, res) {
  const uid = req.user?.user_id ?? null;
  const key = id(req.params.id ?? req.params.itemId);
  exists(
    (
      await query(
        "INSERT INTO favourites(user_id,item_id) SELECT ?,item_id FROM items WHERE item_id=? AND deleted_at IS NULL",
        [uid, key],
      )
    ).affectedRows,
  );
}
export async function remove(req, res) {
  const uid = req.user?.user_id ?? null;
  const key = id(req.params.id ?? req.params.itemId);
  await query("DELETE FROM favourites WHERE user_id=? AND item_id=?", [
    uid,
    key,
  ]);
}
