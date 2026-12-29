import { check, id, date, exists } from "../utils/validators.js";
import { pendingCount } from "./claimModel.js";
const source = ` FROM item_custody d JOIN items i ON i.item_id=d.item_id
 JOIN categories c ON c.category_id=i.category_id
 JOIN users p ON p.user_id=i.user_id
 LEFT JOIN users r ON r.user_id=d.received_by
 LEFT JOIN claims k ON k.item_id=i.item_id AND k.claim_status='approved'
 LEFT JOIN users u ON u.user_id=k.user_id
 LEFT JOIN item_collections x ON x.claim_id=k.claim_id
 LEFT JOIN users v ON v.user_id=x.verified_by
 WHERE i.deleted_at IS NULL AND (i.status<>'closed' OR i.returned_at IS NOT NULL)`;
const fields = `SELECT d.*,i.item_name,i.item_date,i.location,i.status,i.returned_at,c.category_name,p.name reporter,r.name receiver,k.claim_id,k.lost_item_id,u.name claimant,
 x.collection_status,x.campus_id_verified,x.collected_at,v.name verified_by_name`;
export async function records(q, f = {}, key = null) {
  const args = [];
  let where = source;
  if (key) {
    const row = exists(
      (await q(fields + where + " AND i.item_id=?", [key]))[0],
    );
    row.events = await q(
      `SELECT a.description,a.created_at,u.name,a.action FROM activity_logs a LEFT JOIN users u ON u.user_id=a.user_id WHERE (a.entity_type='item' AND a.entity_id=?) OR (a.entity_type='claim' AND a.entity_id IN(SELECT claim_id FROM claims WHERE item_id=?)) ORDER BY a.activity_id DESC`,
      [key, key],
    );
    return row;
  }
  const queues = {
    deposits: "d.custody_status='awaiting_deposit'",
    storage: "d.custody_status IN ('in_storage','ready_for_collection')",
    collections: "d.custody_status='ready_for_collection' AND x.collection_status='ready'",
    history: "d.custody_status='returned'",
    all: "1",
  };
  check(
    Object.values(f).every((v) => typeof v === "string") &&
      Object.hasOwn(queues, f.queue || "all"),
    "Invalid filters",
  );
  where += " AND " + queues[f.queue || "all"];
  if (f.q) {
    where +=
      " AND (d.reference_id LIKE ? OR i.item_name LIKE ? OR k.claim_id=?)";
    args.push(
      "%" + f.q + "%",
      "%" + f.q + "%",
      /^\d+$/.test(f.q) ? Number(f.q) : 0,
    );
  }
  if (f.category_id) {
    where += " AND i.category_id=?";
    args.push(id(f.category_id));
  }
  if (f.status) {
    where += " AND d.custody_status=?";
    args.push(f.status);
  }
  const when =
    f.queue === "history"
      ? "i.returned_at"
      : f.queue === "storage"
        ? "d.deposited_at"
        : f.queue === "collections"
          ? "x.created_at"
          : "i.created_at";
  if (f.from) {
    where += " AND " + when + ">=?";
    args.push(date(f.from));
  }
  if (f.to) {
    where += " AND " + when + "<DATE_ADD(?,INTERVAL 1 DAY)";
    args.push(date(f.to));
  }
  const page = id(f.page || 1);
  return {
    total: (await q("SELECT COUNT(*) total" + where, args))[0].total,
    rows: await q(
      fields +
        where +
        " ORDER BY " +
        when +
        " DESC,i.item_id DESC LIMIT 12 OFFSET " +
        (page - 1) * 12,
      args,
    ),
  };
}
export async function overview(q) {
  return (
    await q(
      `SELECT COUNT(IF(d.custody_status='awaiting_deposit',1,NULL)) awaiting_deposit,
 COUNT(IF(d.custody_status='legacy_unverified',1,NULL)) legacy_unverified,
 COUNT(d.deposited_at) deposited,COUNT(IF(d.custody_status='in_storage',1,NULL)) in_storage,
 COUNT(IF(d.custody_status='ready_for_collection',1,NULL)) ready_for_collection,
 COUNT(i.returned_at) physical_returns,
 COUNT(IF(DATE(d.deposited_at)=CURDATE(),1,NULL)) deposits_today,
 COUNT(IF(DATE(x.collected_at)=CURDATE(),1,NULL)) collections_today,
 ${pendingCount} pending_claims,
 (SELECT COUNT(*) FROM users WHERE role='coordinator' AND account_status='active') active_coordinators` +
        source,
    )
  )[0];
}
