import { pool, transaction, env } from "../config/db.js";
import { check } from "../utils/validators.js";
import { submit, decide } from "../models/claimModel.js";
import { registerCustody, receive } from "../services/custodyService.js";
import { complete } from "../services/collectionService.js";
import { createCoordinator } from "../services/centreService.js";
import bcrypt from "bcrypt";
try {
  check(env.NODE_ENV === "development", "Development only");
  await transaction(async (q) => {
    if ((await q("SELECT item_id FROM items WHERE demo_key='centre-0'")).length)
      return;
    const [admin] = await q(
      "SELECT user_id FROM users WHERE role='admin' AND account_status='active' ORDER BY user_id LIMIT 1",
    );
    check(admin, "Create an administrator first");
    const pass = env.DEMO_COORDINATOR_PASSWORD;
    const { user_id: actor } = await createCoordinator(q, admin.user_id, {
      name: "Demo Desk",
      email: "desk@example.com",
      phone: "0000000000",
      password: pass,
      confirmPassword: pass,
    });
    const users = [];
    for (const name of ["finder", "owner"]) {
      users.push(
        (
          await q(
            "INSERT INTO users(name,email,phone,password_hash,role) VALUES(?,?,'0000000000',?,'student')",
            [
              "Demo " + name,
              name + "@example.com",
              await bcrypt.hash("CampusDemo42", 12),
            ],
          )
        ).insertId,
      );
    }
    const [cat] = await q(
      "SELECT category_id FROM categories WHERE category_name='Bags'",
    );
    for (const [n, color] of [
      "Black",
      "Yellow",
      "Blue",
      "Green",
      "Red",
    ].entries()) {
      const key = (
        await q(
          "INSERT INTO items(user_id,category_id,item_name,description,location,item_date,item_type,demo_key) VALUES(?,?,?,'Fictional collection centre demonstration','Demo library',CURDATE(),'found',?)",
          [users[0], cat.category_id, color + " backpack", "centre-" + n],
        )
      ).insertId;
      await registerCustody(q, key);
      if (n)
        await receive(q, actor, key, {
          physicalMatch: true,
          reporterPresent: true,
          item_condition: "Good",
          storage_location: "Shelf A-0" + n,
        });
      if (n >= 2) {
        const { claim_id: id } = await submit(
          q,
          users[1],
          key,
          null,
          "A stitched name tag inside the zipper.",
          null,
        );
        if (n >= 3)
          await decide(q, actor, id, true, { campusId: true, proofReviewed: true });
        if (n === 4) await complete(q, actor, id, { handedOver: true });
      }
    }
  });
  console.log("Collection centre demo ready");
} catch (e) {
  console.error(e.publicStatus ? e.message : e.code || e.name);
  process.exitCode = 1;
} finally {
  await pool.end();
}
