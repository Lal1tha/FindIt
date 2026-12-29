import { query, transaction } from "../config/db.js";
import { check, exists, field, id } from "../utils/validators.js";
import { notes } from "../models/notificationModel.js";
export async function all(req, res) {
  const uid = req.user?.user_id ?? null;
  return notes(query, uid);
}
export async function unread(req, res) {
  const uid = req.user?.user_id ?? null;
  return (
    await query(
      "SELECT COUNT(*) unread FROM notifications WHERE user_id=? AND is_read=0",
      [uid],
    )
  )[0];
}
export async function markAll(req, res) {
  const uid = req.user?.user_id ?? null;
  await query("UPDATE notifications SET is_read=1 WHERE user_id=?", [uid]);
}
export async function mark(req, res) {
  const uid = req.user?.user_id ?? null;
  const key = id(req.params.id ?? req.params.itemId);
  exists(
    (
      await query(
        "UPDATE notifications SET is_read=1 WHERE user_id=? AND notification_id=?",
        [uid, key],
      )
    ).affectedRows,
  );
}
