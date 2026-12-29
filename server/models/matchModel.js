import { score } from "../services/matchingService.js";
import { notify } from "../services/notificationService.js";
import { fields, source } from "./itemModel.js";
export function suggestions(q, user, key = null) {
  return q(
    "SELECT " +
      fields +
      ",m.match_score,m.match_details,o.item_name AS original,o.item_id AS original_id" +
      source +
      " JOIN matches m ON i.item_id IN (m.lost_item_id,m.found_item_id) JOIN items o ON o.item_id IN (m.lost_item_id,m.found_item_id) AND o.item_id<>i.item_id WHERE i.status IN ('active','matched') AND o.status IN ('active','matched') AND o.user_id=? AND (? IS NULL OR o.item_id=?) ORDER BY match_score DESC",
    [user, user, user, key, key],
  );
}
// Refresh inside the caller's transaction. Preserve existing pairs to avoid repeated notifications.
export async function refresh(q, { preserveHistory = false } = {}) {
  const threshold = Number(process.env.MATCH_THRESHOLD || 65);
  if (!(threshold >= 0 && threshold <= 100))
    throw Error("Invalid MATCH_THRESHOLD");
  const eligible = await q(
    "SELECT * FROM items WHERE deleted_at IS NULL AND status IN ('active','matched')",
  );
  const stale = new Map(
    (await q("SELECT m.* FROM matches m JOIN items l ON l.item_id=m.lost_item_id JOIN items f ON f.item_id=m.found_item_id WHERE l.status IN ('active','matched') AND f.status IN ('active','matched')")).map((m) => [
      m.lost_item_id + "-" + m.found_item_id,
      m,
    ]),
  );
  const matched = new Set();
  for (const lost of eligible.filter((i) => i.item_type === "lost")) {
    for (const found of eligible.filter((i) => i.item_type === "found")) {
      const result = score(lost, found);
      if (!result || result.score < threshold) continue;
      const pair = [lost.item_id, found.item_id],
        key = pair.join("-");
      pair.forEach((id) => matched.add(id));
      if (!stale.has(key)) {
        await q(
          "INSERT INTO matches(lost_item_id,found_item_id,match_score,match_details) VALUES(?,?,?,?)",
          [...pair, result.score, result.details],
        );
        for (const [a, b] of [
          [lost, found],
          [found, lost],
        ])
          await notify(
            q,
            a.user_id,
            "Possible match",
            b.item_name + " resembles " + a.item_name,
            b.item_id,
          );
      } else {
        await q(
          "UPDATE matches SET match_score=?,match_details=? WHERE match_id=?",
          [result.score, result.details, stale.get(key).match_id],
        );
        stale.delete(key);
      }
    }
  }
  if (!preserveHistory) {
    for (const m of stale.values())
      await q("DELETE FROM matches WHERE match_id=?", [m.match_id]);
  }
  for (const item of eligible) {
    const status = matched.has(item.item_id) ? "matched" : "active";
    if (status !== item.status)
      await q("UPDATE items SET status=? WHERE item_id=?", [
        status,
        item.item_id,
      ]);
  }
}
