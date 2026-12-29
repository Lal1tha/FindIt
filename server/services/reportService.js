import { centre, instructions } from "./centreService.js";
import { registerCustody } from "./custodyService.js";
import { locked, open } from "../models/itemModel.js";
import { refresh } from "../models/matchModel.js";
import { normalize } from "./matchingService.js";
import { log } from "./activityService.js";
import { notify } from "./notificationService.js";
import { check, date, id, field } from "../utils/validators.js";
import { save, remove } from "../utils/fileUtils.js";
import { transaction } from "../config/db.js";
async function editable(q, key, user, admin = false) {
  const row = await locked(q, key);
  check(
    admin || row.user_id === user,
    "Only the reporter can manage this report",
    403,
  );
  check(open(row), "Report unavailable for changes", 409);
  if (row.item_type === "found")
    check(
      !(
        await q(
          "SELECT item_id FROM item_custody WHERE item_id=? AND deposited_at IS NOT NULL",
          [key],
        )
      ).length,
      "Stored reports cannot be edited or closed",
      409,
    );
  const claims = await q(
    "SELECT claim_id FROM claims k JOIN items f ON f.item_id=k.item_id WHERE (k.item_id=? OR k.lost_item_id=?) AND (k.claim_status='approved' OR (k.claim_status='pending' AND f.status IN ('active','matched')))",
    [key, key],
  );
  check(!claims.length, "Resolve existing claims first", 409);
  return row;
}
export async function report(req, key = null) {
  const b = req.body,
    user = req.user.user_id;
  const name = field(b.item_name, "Item name", 2, 120),
    location = field(b.location, "Location", 2, 150),
    category = id(b.category_id),
    day = date(b.item_date),
    description = field(b.description, "Description", 10, 2000);
  check(
    day <= new Date().toISOString().slice(0, 10),
    "Choose today or earlier",
  );
  let previous;
  const result = await save("items", req.image, (image) =>
    transaction(async (q) => {
      const old = key ? await editable(q, key, user) : null;
      const type = old?.item_type || b.item_type;
      check(["lost", "found"].includes(type), "Choose lost or found");
      check(
        (
          await q("SELECT category_id FROM categories WHERE category_id=?", [
            category,
          ])
        ).length,
        "Unknown category",
      );
      const similar = (
        await q(
          "SELECT * FROM items WHERE user_id=? AND item_type=? AND category_id=? AND status IN ('matched','active') AND item_id<>? AND deleted_at IS NULL",
          [user, type, category, key || 0],
        )
      ).filter((i) => normalize(i.item_name) === normalize(name));
      check(
        !similar.some(
          (i) =>
            normalize(i.location) === normalize(location) &&
            i.item_date === day,
        ),
        "An identical open report exists. Edit it or distinguish the item name.",
        409,
      );
      const args = [
        name,
        category,
        location,
        day,
        description,
        image || old?.image || null,
      ];
      if (old) {
        previous = old.image;
        await q(
          "UPDATE items SET item_name=?,category_id=?,location=?,item_date=?,description=?,image=? WHERE item_id=?",
          [...args, key],
        );
      } else
        key = (
          await q(
            "INSERT INTO items(item_name,category_id,location,item_date,description,image,item_type,user_id) VALUES(?,?,?,?,?,?,?,?)",
            [...args, type, user],
          )
        ).insertId;
      if (!old && type === "found") {
        check(
          b.acknowledge === true || b.acknowledge === "true",
          "Confirm the mandatory physical deposit",
        );
        const c = await centre(q);
        const ref = await registerCustody(q, key);
        await notify(
          q,
          user,
          "Awaiting deposit",
          ref +
            " · " +
            instructions(c) +
            " · " +
            (c.is_active
              ? c.deposit_instructions
              : "Centre inactive. Check the centre page before visiting."),
          key,
        );
      }
      const action = old ? "Report updated" : "Report created";
      await log(q, user, action, "item", key);
      await notify(q, user, action, name, key);
      await refresh(q);
      return {
        item_id: key,
        reference_id: (
          await q(
            "SELECT CONCAT('FI-',YEAR(created_at),'-',LPAD(item_id,GREATEST(6,CHAR_LENGTH(item_id)),'0')) ref FROM items WHERE item_id=?",
            [key],
          )
        )[0].ref,
        warning: similar.length
          ? "You have another similar report in My Reports."
          : null,
      };
    }),
  );
  if (req.image && previous) await remove("items", previous);
  return result;
}
export async function close(user, key, archive = false, admin = false) {
  return transaction(async (q) => {
    const row = await editable(q, key, user, admin);
    await q(
      "UPDATE items SET status='closed',closed_at=NOW(),deleted_at=IF(?,NOW(),NULL) WHERE item_id=?",
      [Number(archive), key],
    );
    const action = archive ? "Report archived" : "Report closed";
    await log(q, user, action, "item", key);
    await notify(q, row.user_id, action, row.item_name, archive ? null : key);
    await refresh(q);
  });
}
