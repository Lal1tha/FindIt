import { check, field, exists } from "../utils/validators.js";
import { locked, open } from "../models/itemModel.js";
import { centre } from "./centreService.js";
import { authorizeCollection } from "./collectionService.js";
import { notify } from "./notificationService.js";
import { log } from "./activityService.js";
export async function registerCustody(q, key) {
  await q(
    "INSERT INTO item_custody(item_id,reference_id,custody_status) SELECT item_id,CONCAT('FI-',YEAR(created_at),'-',LPAD(item_id,GREATEST(6,CHAR_LENGTH(item_id)),'0')),'awaiting_deposit' FROM items WHERE item_id=? AND item_type='found'",
    [key],
  );
  return (await custody(q, key)).reference_id;
}
export async function custody(q, key) {
  return exists(
    (
      await q("SELECT * FROM item_custody WHERE item_id=? FOR UPDATE", [key])
    )[0],
  );
}
function shelf(value) {
  const location = field(value, "Storage location", 2, 80);
  check(
    /^[\p{L}\p{N}][\p{L}\p{N} .\/-]+$/u.test(location),
    "Use a shelf, locker or bin label",
  );
  return location;
}
export async function receive(q, actor, key, b) {
  const c = await centre(q, true),
    item = await locked(q, key),
    d = await custody(q, key);
  check(
    item.user_id !== actor,
    "A different coordinator must receive your item",
    403,
  );
  check(
    item.item_type === "found" && !item.returned_at &&
      (open(item) || item.status === "claimed") &&
      ["legacy_unverified", "awaiting_deposit"].includes(d.custody_status) &&
      !d.deposited_at,
    "Receipt unavailable",
    409,
  );
  const unknownDepositor =
    d.custody_status === "legacy_unverified" && b.alreadyOnSite === true;
  check(
    b.physicalMatch === true && (unknownDepositor || b.reporterPresent === true),
    "Confirm physical match and reporter handoff",
  );
  const location = b.storage_location ? shelf(b.storage_location) : null;
  await q(
    "UPDATE item_custody SET custody_status='in_storage',deposited_by=?,received_by=?,deposited_at=NOW(),item_condition=?,storage_location=?,internal_notes=? WHERE item_id=?",
    [
      unknownDepositor ? null : item.user_id,
      actor,
      b.item_condition ? field(b.item_condition, "Condition", 2, 200) : null,
      location,
      b.internal_notes ? field(b.internal_notes, "Notes", 1, 500) : null,
      key,
    ],
  );
  await log(
    q,
    actor,
    (unknownDepositor ? "Received on site" : "Received from reporter") + (location ? " at " + location : ""),
    "item",
    key,
  );
  await notify(
    q,
    item.user_id,
    "Deposit confirmed",
    d.reference_id + " received at " + c.name,
    key,
  );
  if (item.status === "claimed") {
    const claim = exists(
      (
        await q(
          "SELECT * FROM claims WHERE item_id=? AND claim_status='approved' FOR UPDATE",
          [key],
        )
      )[0],
    );
    check(
      actor !== claim.user_id,
      "Another coordinator must receive this item",
      403,
    );
    await authorizeCollection(q, claim);
  }
}
export async function move(q, actor, key, b) {
  const d = await custody(q, key),
    location = shelf(b.storage_location);
  check(
    ["in_storage", "ready_for_collection"].includes(d.custody_status) &&
      location !== d.storage_location,
    "Choose another location for a stored item",
    409,
  );
  await q("UPDATE item_custody SET storage_location=? WHERE item_id=?", [
    location,
    key,
  ]);
  await q(
    "INSERT INTO activity_logs(user_id,action,entity_type,entity_id,description) VALUES(?,'Storage moved','item',?,?)",
    [actor, key, d.storage_location + " → " + location],
  );
}
