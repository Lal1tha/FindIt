import { authorizeCollection } from "../services/collectionService.js";
import { locked, open } from "./itemModel.js";
import { refresh } from "./matchModel.js";
import { notify } from "../services/notificationService.js";
import { log } from "../services/activityService.js";
import { check, exists, field } from "../utils/validators.js";

// Campus-wide workload. Reviewer conflicts restrict the detail list separately.
const actionable = `k.claim_status='pending' AND i.item_type='found'
  AND i.status IN ('active','matched') AND i.deleted_at IS NULL AND i.returned_at IS NULL
  AND d.custody_status='in_storage' AND d.deposited_at IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM claims winner WHERE winner.item_id=k.item_id AND winner.claim_status='approved')
  AND NOT EXISTS (SELECT 1 FROM item_collections pickup WHERE pickup.item_id=k.item_id)`;

export const pendingCount = `(SELECT COUNT(*) FROM claims k
  JOIN items i ON i.item_id=k.item_id JOIN item_custody d ON d.item_id=i.item_id
  WHERE ${actionable})`;

export function claims(q, user = null, key = null, coordinator = false) {
  const extra = user
    ? ",NULL AS evidence"
    : coordinator
      ? ",u.name,k.proof_image IS NOT NULL AS evidence"
      : ",u.name,u.email,u.phone,k.proof_image IS NOT NULL AS evidence";
  return q(
    "SELECT d.reference_id,d.custody_status,k.reviewer_role,x.collection_status,x.campus_id_verified,k.claim_id,k.item_id,k.user_id,k.lost_item_id,k.proof_description,k.claim_status,k.admin_remarks,k.reviewed_at,k.created_at,i.item_name,i.returned_at,l.item_name AS lost_name" +
      extra + (user ? "" : `,CASE WHEN ${actionable} THEN 1 ELSE 0 END AS actionable`) +
      " FROM claims k JOIN items i ON i.item_id=k.item_id LEFT JOIN item_custody d ON d.item_id=k.item_id LEFT JOIN item_collections x ON x.claim_id=k.claim_id JOIN users u ON u.user_id=k.user_id LEFT JOIN items l ON l.item_id=k.lost_item_id WHERE " +
      (coordinator
        ? "( (k.claim_status='pending' AND i.status IN ('active','matched')) OR k.claim_status='approved') AND i.deleted_at IS NULL AND i.returned_at IS NULL AND COALESCE(x.collection_status,'')<>'completed' AND i.user_id<>? AND NOT EXISTS (SELECT 1 FROM claims own WHERE own.item_id=i.item_id AND own.user_id=?) AND "
        : "") +
      "(? IS NULL OR k.user_id=?) AND (? IS NULL OR k.claim_id=?) ORDER BY (k.claim_status='pending') DESC,k.claim_id DESC",
    [...(coordinator ? [coordinator, coordinator] : []), user, user, key, key],
  );
}
export function canClaim(item, user) {
  check(item.user_id !== user, "You cannot claim your own report", 403);
  check(
    item.item_type === "found" && !item.returned_at && open(item),
    "Item unavailable for claims",
    409,
  );
}
export async function submit(q, user, key, lost, proof, image) {
  const item = await locked(q, key);
  canClaim(item, user);
  const [receipt] = await q(
    "SELECT item_id FROM item_custody WHERE item_id=? AND custody_status='in_storage' AND deposited_at IS NOT NULL FOR UPDATE",
    [key],
  );
  check(receipt, "Wait for physical receipt at the centre", 409);
  if (lost) {
    const link = await locked(q, lost);
    check(
      link.user_id === user &&
        link.item_type === "lost" &&
        open(link) &&
        link.category_id === item.category_id &&
        link.item_date <= item.item_date,
      "Choose your eligible lost report",
    );
    check(
      !(
        await q(
          "SELECT claim_id FROM claims k JOIN items i ON i.item_id=k.item_id WHERE k.lost_item_id=? AND (k.claim_status='approved' OR (k.claim_status='pending' AND i.status IN ('active','matched')))",
          [lost],
        )
      ).length,
      "That lost report already has a live claim",
      409,
    );
  }
  const result = await q(
    "INSERT INTO claims(item_id,user_id,lost_item_id,proof_description,proof_image) VALUES(?,?,?,?,?)",
    [key, user, lost, proof, image],
  );
  await log(q, user, "Claim submitted", "claim", result.insertId);
  await notify(
    q,
    user,
    "Claim submitted",
    item.item_name,
    result.insertId,
    "claim",
  );
  await notify(q, item.user_id, "New claim", item.item_name, key);
  return { claim_id: result.insertId };
}
export async function decide(q, actor, key, approve, body = {}) {
  const claim = exists(
    (await q("SELECT * FROM claims WHERE claim_id=? FOR UPDATE", [key]))[0],
  );
  const item = await locked(q, claim.item_id);
  check(
    claim.claim_status === "pending" && item.item_type === "found" && !item.returned_at && open(item),
    "Already reviewed or unavailable",
    409,
  );
  check(
    claim.user_id !== actor &&
      item.user_id !== actor &&
      !(
        await q("SELECT claim_id FROM claims WHERE item_id=? AND user_id=?", [
          item.item_id,
          actor,
        ])
      ).length,
    "An independent reviewer must decide this claim",
    403,
  );
  const [reviewer] = await q(
    "SELECT role FROM users WHERE user_id=? AND account_status='active' AND must_change_password=0 FOR UPDATE",
    [actor],
  );
  check(
    reviewer?.role === "coordinator",
    "Reviewer access required",
    403,
  );
  if (approve) {
    check(body.proofReviewed === true && body.campusId === true,
      "Review ownership proof and verify campus ID in person");
    await authorizeCollection(q, claim, actor);
  }
  const reason = approve
    ? "Ownership verified"
    : field(body.admin_remarks, "Rejection reason", 3, 1000);
  async function review(row, status, note) {
    await q(
      "UPDATE claims SET claim_status=?,admin_remarks=?,reviewed_by=?,reviewer_role=?,reviewed_at=NOW() WHERE claim_id=?",
      [status, note, actor, reviewer.role, row.claim_id],
    );
    await notify(
      q,
      row.user_id,
      "Claim " + status,
      item.item_name + " · " + note,
      row.claim_id,
      "claim",
    );
    await log(q, actor, "Claim " + status, "claim", row.claim_id);
  }
  await review(claim, approve ? "approved" : "rejected", reason);
  await notify(
    q,
    item.user_id,
    approve ? "Claim approved" : "Claim rejected",
    item.item_name,
    item.item_id,
  );
  if (approve) {
    await q("UPDATE items SET status='claimed' WHERE item_id=?", [
      item.item_id,
    ]);
    await refresh(q, { preserveHistory: true });
  }
}
