import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { claims, submit, decide } from "../models/claimModel.js";
import { list } from "../models/itemModel.js";
import { receive } from "../services/custodyService.js";
import { complete } from "../services/collectionService.js";

// Isolated SQL fixture. SQLite cannot exercise MySQL row locks.
function fixture(t) {
  const db = new DatabaseSync(":memory:");
  db.function("YEAR", value => String(value).slice(0, 4));
  db.function("CHAR_LENGTH", value => String(value).length);
  db.function("GREATEST", (a, b) => Math.max(a, b));
  db.function("LPAD", (value, width, pad) => String(value).padStart(width, pad));
  t.after(() => db.close());
  db.exec(`
    CREATE TABLE users(user_id PRIMARY KEY,name,role,account_status,must_change_password);
    INSERT INTO users VALUES(1,'Desk','coordinator','active',0),(2,'Owner','student','active',0),
      (3,'Other','staff','active',0),(4,'Admin','admin','active',0);
    CREATE TABLE categories(category_id,category_name);
    INSERT INTO categories VALUES(1,'Bags');
    CREATE TABLE collection_centres(id,name,is_active);
    INSERT INTO collection_centres VALUES(1,'Desk',1);
    CREATE TABLE items(item_id PRIMARY KEY,user_id,item_type,item_name,status,category_id,item_date,
      deleted_at,returned_at,closed_at,created_at,description,location,image);
    INSERT INTO items(item_id,user_id,item_type,item_name,status,category_id)
      VALUES(8,5,'found','Bag','active',1);
    CREATE TABLE item_custody(item_id,reference_id,custody_status,deposited_at,deposited_by,
      received_by,item_condition,storage_location,internal_notes);
    INSERT INTO item_custody(item_id,reference_id,custody_status) VALUES(8,'FI-8','awaiting_deposit');
    CREATE TABLE claims(claim_id INTEGER PRIMARY KEY,item_id,user_id,lost_item_id,proof_description,
      proof_image,claim_status DEFAULT 'pending',reviewer_role,admin_remarks,reviewed_by,reviewed_at,created_at);
    CREATE TABLE item_collections(claim_id PRIMARY KEY,item_id UNIQUE,claimant_id,
      collection_status DEFAULT 'ready',campus_id_verified,verified_by,verified_at,collected_at);
    CREATE TABLE activity_logs(user_id,action,entity_type,entity_id,description);
    CREATE TABLE notifications(user_id,title,message,notification_type,reference_type,reference_id);
    CREATE TABLE matches(match_id,lost_item_id,found_item_id);
    INSERT INTO matches VALUES(1,7,8);
    CREATE TABLE favourites(item_id,user_id);
  `);
  const q = async (sql, args = []) => {
    const stmt = db.prepare(sql.replace(" FOR UPDATE", "").replaceAll("NOW()", "CURRENT_TIMESTAMP"));
    if (sql.startsWith("SELECT")) return stmt.all(...args);
    const result = stmt.run(...args);
    return { insertId: result.lastInsertRowid, affectedRows: result.changes };
  };
  return q;
}
const receipt = { physicalMatch: true, reporterPresent: true, storage_location: "A1", item_condition: "Good" };
const verified = { campusId: true, proofReviewed: true };
const pickup = { handedOver: true };
const file = (q, user) => submit(q, user, 8, null, "Unique stitched pattern", "proof.webp");

test("browse before deposit, claim only after confirmed receipt", async t => {
  const q = fixture(t);
  const [row] = await list(q, 2, { item_type: "found" });
  assert.equal(row.custody_status, "awaiting_deposit");
  await assert.rejects(file(q, 2), /physical receipt/);
  await receive(q, 1, 8, receipt);
  await assert.rejects(receive(q, 1, 8, receipt), /Receipt unavailable/);
  await assert.rejects(file(q, 5), /own report/);
  await file(q, 2);
  await decide(q, 1, 1, false, { admin_remarks: "Proof differs" });
  await file(q, 3);
  assert.equal((await claims(q, 2))[0].claim_status, "rejected");
});

test("one approved pickup, evidence until return, competing history preserved", async t => {
  const q = fixture(t);
  await receive(q, 1, 8, receipt);
  await file(q, 2);
  await file(q, 3);
  await assert.rejects(decide(q, 4, 1, true, verified), /Reviewer access/);
  await assert.rejects(decide(q, 1, 1, true, { campusId: true }), /ownership proof/);
  await assert.rejects(decide(q, 1, 1, true, { proofReviewed: true }), /campus ID/);
  await decide(q, 1, 1, true, verified);
  const desk = () => claims(q, null, 1, 1);
  assert.equal((await desk())[0].evidence, 1);
  assert.equal((await claims(q, null, 1, 2)).length, 0);
  await assert.rejects(decide(q, 1, 2, true, verified), /unavailable/);
  await assert.rejects(complete(q, 1, 2, pickup), /eligible/);
  await assert.rejects(complete(q, 1, 1, {}), /handover/);
  await complete(q, 1, 1, pickup);
  await assert.rejects(complete(q, 1, 1, pickup), /eligible/);
  await assert.rejects(file(q, 4), /unavailable/);
  assert.equal((await desk()).length, 0);
  assert.equal((await claims(q, 3))[0].claim_status, "pending");
  assert.equal((await q("SELECT * FROM matches")).length, 1);
  assert.equal((await q("SELECT * FROM item_custody"))[0].custody_status, "returned");
});

test("historical approval requires receipt and in-person checks, revoked pickup blocked", async t => {
  const q = fixture(t);
  await q("UPDATE items SET status='claimed'");
  await q("UPDATE item_custody SET custody_status='legacy_unverified'");
  await q("INSERT INTO claims(item_id,user_id,claim_status) VALUES(8,2,'approved')");
  await assert.rejects(complete(q, 1, 1, pickup), /eligible/);
  await receive(q, 1, 8, { ...receipt, alreadyOnSite: true });
  await assert.rejects(complete(q, 1, 1, pickup), /campus ID/);
  await q("UPDATE item_collections SET collection_status='revoked'");
  await assert.rejects(complete(q, 1, 1, { ...pickup, ...verified }), /eligible/);
  assert.equal((await claims(q, 2))[0].claim_status, "approved");
});

test("historical pending claim stays pending until receipt and explicit approval", async t => {
  const q = fixture(t);
  await q("INSERT INTO claims(item_id,user_id) VALUES(8,2)");
  await assert.rejects(decide(q, 1, 1, true, verified), /receipt/);
  await receive(q, 1, 8, { physicalMatch: true, reporterPresent: true });
  assert.equal((await claims(q, 2))[0].claim_status, "pending");
  await decide(q, 1, 1, true, verified);
  await q("UPDATE collection_centres SET is_active=0");
  await assert.rejects(complete(q, 1, 1, pickup), /closed/);
});

test("historical handover closes only the linked owner's lost report", async t => {
  const q = fixture(t);
  await q("INSERT INTO items(item_id,user_id,item_type,item_name,status) VALUES(7,2,'lost','Bag','active')");
  await q("UPDATE items SET status='claimed' WHERE item_id=8");
  await q("UPDATE item_custody SET custody_status='legacy_unverified'");
  await q("INSERT INTO claims(item_id,user_id,lost_item_id,claim_status) VALUES(8,2,7,'approved')");
  await receive(q, 1, 8, { physicalMatch: true, alreadyOnSite: true });
  await complete(q, 1, 1, { ...pickup, ...verified });
  assert.equal((await q("SELECT status FROM items WHERE item_id=7"))[0].status, "closed");
});
