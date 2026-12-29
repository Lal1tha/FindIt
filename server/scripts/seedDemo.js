import bcrypt from "bcrypt";
import { env, transaction, pool } from "../config/db.js";
import { refresh } from "../models/matchModel.js";
import { submit } from "../models/claimModel.js";
import { log } from "../services/activityService.js";
import { check } from "../utils/validators.js";
const examples = [
  ["Silver keys", 4, "Arts block", 5],
  ["Fitness watch", 7, "Sports hall", 6],
  ["Pocket notebook", 1, "Science lab", 4],
  ["Leather wallet", 3, "Dining hall", 3],
  ["Blue phone", 0, "Main library", 1],
  ["Blue phone", 0, "Main library", 1],
  ["Orange backpack", 5, "Lecture hall", 0],
  ["Orange backpack", 5, "Lecture hall", 0],
  ["Black headphones", 0, "Computer lab", 2],
  ["Library keys", 4, "Front gate", 5],
  ["Green journal", 1, "Cafeteria", 4],
  ["Brown wallet", 3, "Bus stop", 3],
  ["Sports watch", 7, "West court", 6],
  ["Wireless headphones", 0, "Study lounge", 2],
  ["Travel backpack", 5, "East wing", 0],
];
const categories = [
  "Electronics",
  "Books and Stationery",
  "ID Cards",
  "Wallets and Purses",
  "Keys",
  "Bags",
  "Clothing",
  "Accessories",
  "Other",
];
try {
  check(env.NODE_ENV === "development", "Demo requires development mode");
  const hash = await bcrypt.hash("CampusDemo42", 12);
  await transaction(async (q) => {
    const [admin] = await q(
      "SELECT user_id FROM users WHERE role='admin' AND account_status='active' ORDER BY user_id LIMIT 1",
    );
    check(admin, "Run seed:admin first");
    if ((await q("SELECT item_id FROM items WHERE demo_key='sample-0'")).length)
      return;
    const users = [];
    for (const [name, role] of [
      ["Asha Rao", "student"],
      ["Kabir Das", "staff"],
      ["Mira Paul", "student"],
    ]) {
      users.push(
        (
          await q(
            "INSERT INTO users(name,email,password_hash,phone,role) VALUES(?,?,?,?,?)",
            [
              name,
              name.split(" ")[0].toLowerCase() + "@example.com",
              hash,
              "0000000000",
              role,
            ],
          )
        ).insertId,
      );
    }
    const ids = [];
    for (const [i, [name, category, location, pic]] of examples.entries()) {
      const found = i < 4 || i % 2 === 1;
      const [cat] = await q(
        "SELECT category_id FROM categories WHERE category_name=?",
        [categories[category]],
      );
      const user = users[found ? 1 : 0],
        days = [101, 80, 52, 39, 20, 19, 12, 11, 9, 7, 6, 4, 3, 2, 1][i];
      const result = await q(
        `INSERT INTO items(user_id,category_id,item_name,description,location,item_date,image,item_type,demo_key,created_at) VALUES(?,?,?,?,?,DATE_SUB(CURDATE(),INTERVAL ? DAY),?,?,?,DATE_SUB(NOW(),INTERVAL ? DAY))`,
        [
          user,
          cat.category_id,
          name,
          (found ? "Found" : "Last seen") +
            " near the entrance to " +
            location +
            ". " +
            (found
              ? "Please describe a unique feature in your claim."
              : "Please check for similar found reports."),
          location,
          days,
          "demo-" + pic + ".svg",
          found ? "found" : "lost",
          "sample-" + i,
          days,
        ],
      );
      ids.push(result.insertId);
      await log(q, user, "Report created", "item", result.insertId);
    }
    await refresh(q);
    for (const [index, detail] of [
      "The ring has a little brass tag marked A7.",
      "The inside strap is engraved with my initials.",
      "My timetable is on the inside cover.",
      "There is a folded blue paper crane inside.",
    ].entries()) {
      const { claim_id } = await submit(
        q,
        users[0],
        ids[index],
        null,
        detail,
        null,
      );
      // Historical fixtures only, restricted to the just-created fictional rows.
      if (index < 3)
        await q(
          "UPDATE claims SET claim_status=?,reviewed_by=?,reviewed_at=NOW(),admin_remarks=? WHERE claim_id=?",
          [
            index === 2 ? "rejected" : "approved",
            admin.user_id,
            index === 2
              ? "Notebook contents do not match"
              : "Historical demonstration",
            claim_id,
          ],
        );
      if (index < 2)
        await q(
          "UPDATE items SET status=?,closed_at=IF(?=0,NOW(),NULL),returned_at=IF(?=0,NOW(),NULL) WHERE item_id=?",
          [index ? "claimed" : "closed", index, index, ids[index]],
        );
    }
    if (
      (
        await q(
          "SELECT 1 FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='item_custody'",
        )
      ).length
    ) {
      for (const key of ids)
        await q(
          "INSERT INTO item_custody(item_id,reference_id,custody_status) SELECT item_id,CONCAT('FI-',YEAR(created_at),'-',LPAD(item_id,GREATEST(6,CHAR_LENGTH(item_id)),'0')),IF(returned_at IS NULL,'legacy_unverified','returned') FROM items WHERE item_type='found' AND item_id=?",
          [key],
        );
    }
    await refresh(q);
    await q("INSERT INTO favourites(user_id,item_id) VALUES(?,?),(?,?)", [
      users[0],
      ids[5],
      users[1],
      ids[6],
    ]);
  });
  console.log("Demo data ready");
} catch (e) {
  console.error(e.publicStatus ? e.message : e.code || e.name);
  process.exitCode = 1;
} finally {
  await pool.end();
}
