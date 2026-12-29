import { check } from "../utils/validators.js";
import { locked, open } from "../models/itemModel.js";
import { refresh } from "../models/matchModel.js";
import { centre } from "./centreService.js";
import { notify } from "./notificationService.js";
import { log } from "./activityService.js";

export async function authorizeCollection(q, claim, reviewer = null) {
  await centre(q, true);
  const stored = await q(
    "UPDATE item_custody SET custody_status='ready_for_collection' WHERE item_id=? AND custody_status='in_storage' AND deposited_at IS NOT NULL",
    [claim.item_id],
  );
  check(stored.affectedRows === 1, "Physical receipt required", 409);
  // Historical approvals have no recorded ID check. Confirm it at pickup.
  await q(
    "INSERT INTO item_collections(claim_id,item_id,claimant_id,campus_id_verified,verified_by,verified_at) VALUES(?,?,?,?,?,CASE WHEN ? IS NULL THEN NULL ELSE NOW() END)",
    [claim.claim_id, claim.item_id, claim.user_id, reviewer ? 1 : 0, reviewer, reviewer],
  );
}

export async function complete(q, actor, id, body) {
  await centre(q, true);
  const [claim] = await q(
    "SELECT k.*,d.reference_id,x.campus_id_verified FROM claims k " +
    "JOIN items i ON i.item_id=k.item_id JOIN item_custody d ON d.item_id=i.item_id " +
    "JOIN item_collections x ON x.claim_id=k.claim_id AND x.item_id=i.item_id AND x.claimant_id=k.user_id " +
    "WHERE k.claim_id=? AND k.claim_status='approved' AND i.item_type='found' AND i.status='claimed' " +
    "AND i.deleted_at IS NULL AND i.returned_at IS NULL AND d.deposited_at IS NOT NULL " +
    "AND d.custody_status='ready_for_collection' AND x.collection_status='ready' AND x.collected_at IS NULL " +
    "AND i.user_id<>? AND NOT EXISTS (SELECT 1 FROM claims own WHERE own.item_id=i.item_id AND own.user_id=?) FOR UPDATE",
    [id, actor, actor],
  );
  check(claim, "No eligible approved pickup", 409);
  check(body.handedOver === true, "Confirm handover to the approved claimant");
  if (!claim.campus_id_verified)
    check(body.campusId === true && body.proofReviewed === true, "Check campus ID and ownership proof");
  const result = await q(
    "UPDATE item_collections SET collection_status='completed',campus_id_verified=1,verified_by=?,verified_at=NOW(),collected_at=NOW() WHERE claim_id=? AND collection_status='ready' AND collected_at IS NULL",
    [actor, id],
  );
  check(result.affectedRows === 1, "Return already recorded", 409);
  const key = claim.item_id;
  const item = await locked(q, key);
  await q("UPDATE item_custody SET custody_status='returned' WHERE item_id=?", [key]);
  await q(
    "UPDATE items SET status='closed',closed_at=NOW(),returned_at=NOW() WHERE item_id=?",
    [key],
  );
  if (claim.lost_item_id) {
    const lost = await locked(q, claim.lost_item_id);
    check(
      lost.item_type === "lost" && lost.user_id === claim.user_id && open(lost),
      "Invalid linked report",
      409,
    );
    await q(
      "UPDATE items SET status='closed',closed_at=NOW() WHERE item_id=?",
      [lost.item_id],
    );
    await log(q, actor, "Linked report closed", "item", lost.item_id);
    await notify(
      q,
      lost.user_id,
      "Report closed",
      lost.item_name,
      lost.item_id,
    );
  }
  for (const user of [item.user_id, claim.user_id])
    await notify(
      q,
      user,
      "Item returned",
      claim.reference_id + " · " + item.item_name,
      key,
    );
  await log(q, actor, "Item returned", "item", key);
  await refresh(q, { preserveHistory: true });
  return { returned: true };
}
