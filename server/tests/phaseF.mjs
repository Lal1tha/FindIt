import bcrypt from "bcrypt";
import { tmpdir } from "node:os";
import { flows } from "./phaseF-browser.mjs";
import { spawn, execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, unlinkSync, existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { resolve, dirname } from "node:path";
import { mkdtempSync, rmSync, realpathSync } from "node:fs";
import { once } from "node:events";
import { createServer } from "node:net";
import mysql from "mysql2/promise";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
import sharp from "sharp";
const secret = () => randomBytes(32).toString("hex");
// Never use the application's database or credentials for this suite.
for (const port of [35371, 35372, 35373]) {
  const probe = createServer().listen(port, "127.0.0.1");
  await once(probe, "listening");
  await new Promise((done) => probe.close(done));
}
const binary =
  process.env.MYSQLD_PATH ||
  "C:/Program Files/MySQL/MySQL Server 8.0/bin/mysqld.exe";
assert(existsSync(binary), "Set MYSQLD_PATH to your MySQL 8 server executable");
const parent = realpathSync(tmpdir());
const lab = mkdtempSync(join(parent, "FindIt-phaseF-"));
const init = join(lab, "boot.sql");
execFileSync(
  binary,
  ["--no-defaults", "--initialize-insecure", "--datadir=" + lab, "--console"],
  { windowsHide: true, stdio: "ignore" },
);
const env = {
  ...process.env,
  NODE_ENV: "development",
  DB_HOST: "127.0.0.1",
  DB_PORT: "35371",
  DB_NAME: "findit_test",
  DB_USER: "root",
  DB_PASSWORD: secret(),
  ADMIN_NAME: "Test Admin",
  ADMIN_EMAIL: "review@example.com",
  ADMIN_PASSWORD: secret() + "Az9",
  DB_PUBLIC_KEY: join(lab, "public_key.pem"),
  CLIENT_URL: "http://localhost:35373",
  SESSION_SECRET: secret(),
  PORT: "35372",
};
writeFileSync(
  init,
  "ALTER USER 'root'@'localhost' IDENTIFIED BY '" + env.DB_PASSWORD + "';\n",
);
const db = spawn(
  binary,
  [
    "--no-defaults",
    "--datadir=" + lab,
    "--init-file=" + init,
    "--no-monitor",
    "--mysqlx=OFF",
    "--bind-address=127.0.0.1",
    "--port=" + env.DB_PORT,
    "--console",
  ],
  { windowsHide: true, stdio: "ignore" },
);
let conn,
  server,
  verified = false;
let count = 0;
function pass(label) {
  console.log("PASS", ++count, label);
}
try {
  for (let i = 0; i < 60 && !conn; i++) {
    await wait(500);
    if (db.exitCode !== null) throw Error("Test instance failed to start");
    try {
      conn = await mysql.createConnection({
        host: env.DB_HOST,
        port: +env.DB_PORT,
        user: "root",
        password: env.DB_PASSWORD,
        serverPublicKey: readFileSync(env.DB_PUBLIC_KEY),
        multipleStatements: true,
      });
    } catch (e) {
      if (i === 59) throw e;
    }
  }
  assert(conn);
  const [[metadata]] = await conn.query(
    "SELECT @@datadir dir, @@port port, VERSION() version",
  );
  assert.equal(realpathSync(metadata.dir), lab);
  assert.equal(Number(metadata.port), 35371);
  verified = true;
  pass("Isolated MySQL " + metadata.version + " and dedicated datadir");
  unlinkSync(init);
  const sql = (file) =>
    readFileSync("../database/" + file + ".sql", "utf8").replaceAll(
      "findit_db",
      "findit_test",
    );
  await conn.query(sql("schema").split("-- Phase 2")[0]);
  await conn.query(sql("seed"));
  await conn.execute(
    "INSERT INTO users(name,email,phone,password_hash,role) VALUES(?,?,'',?,'admin')",
    [
      env.ADMIN_NAME,
      env.ADMIN_EMAIL,
      await bcrypt.hash(env.ADMIN_PASSWORD, 12),
    ],
  );
  await conn.query(
    "INSERT INTO items(user_id,category_id,item_name,description,location,item_date,item_type,returned_at,status) VALUES(1,1,'Older','Older item','Hall',CURDATE(),'found',NULL,'active'),(1,1,'Past','Past return','Hall',CURDATE(),'found',NOW(),'closed')",
  );
  await conn.query(sql("migrations/002_collection_centre"));
  const query = async (sql) => (await conn.query(sql))[0];
  assert.equal((await query("SHOW TABLES")).length, 13);
  assert.equal((await query("SELECT * FROM collection_centres")).length, 1);
  pass("13 tables and single centre");
  assert.deepEqual(
    (
      await query("SELECT custody_status FROM item_custody ORDER BY item_id")
    ).map((x) => x.custody_status),
    ["legacy_unverified", "returned"],
  );
  pass("Legacy receipt and return backfill");
  const bind = join(lab, "local.cjs");
  writeFileSync(
    bind,
    "const p=require('node:net').Server.prototype,listen=p.listen;p.listen=function(port,cb){return listen.call(this,Number(port),'127.0.0.1',cb)}",
  );
  server = spawn(process.execPath, ["--require", bind, resolve("server.js")], {
    cwd: lab,
    env,
    stdio: "ignore",
    windowsHide: true,
  });
  for (let attempt = 0; attempt < 60; attempt++) {
    await wait(250);
    assert.equal(server.exitCode, null);
    if (
      await fetch("http://127.0.0.1:" + env.PORT + "/api/health")
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
  }
  const apiBase = "http://127.0.0.1:" + env.PORT + "/api/";
  function session() {
    let cookie = "";
    return async function send(
      path,
      method = "GET",
      body,
      expected = 200,
      csrf = true,
    ) {
      const headers = {};
      if (method !== "GET" && csrf)
        headers["X-CSRF-Token"] = (await send("auth/csrf-token")).token;
      if (cookie) headers.cookie = cookie;
      if (body && !(body instanceof FormData)) {
        headers["Content-Type"] = "application/json";
        body = JSON.stringify(body);
      }
      const res = await fetch(apiBase + path, { method, headers, body });
      if (res.headers.has("set-cookie"))
        cookie = res.headers.get("set-cookie").split(";")[0];
      const data = res.headers.get("content-type")?.includes("json")
        ? await res.json()
        : {};
      if (expected)
        assert.equal(res.status, expected, path + " HTTP " + res.status);
      return expected ? data.data : res.status;
    };
  }
  const guest = session(),
    admin = session(),
    desk = session(),
    student = session(),
    staff = session(),
    rival = session(),
    third = session();
  const login = (send, email, password) =>
    send("auth/login", "POST", { email, password });
  const password = secret() + "Aa2",
    initial = secret() + "Aa2",
    changed = secret() + "Ab3";
  const mail = (name) => name + "@example.org";
  const account = (name) => ({
    name,
    email: mail(name),
    phone: "1234567890",
    password,
    confirmPassword: password,
  });
  await guest("health");
  pass("Express health reads MySQL");
  await guest("admin/users", "GET", null, 401);
  await guest("claims/my-claims", "GET", null, 401);
  await guest("coordinator/custody", "GET", null, 401);
  pass("Guest API guards");
  await guest("auth/register", "POST", account("Guest"), 403, false);
  pass("CSRF rejection");
  await guest(
    "auth/register",
    "POST",
    { ...account("Guest"), role: "admin" },
    400,
  );
  pass("Privileged registration rejected");
  for (const [send, name, role] of [
    [student, "Student", "student"],
    [staff, "Staff", "staff"],
    [rival, "Rival", "student"],
    [third, "Third", "student"],
  ]) {
    await send("auth/register", "POST", { ...account(name), role }, 201);
    await login(send, mail(name), password);
    const me = await send("auth/me");
    assert.equal(me.role, role);
    assert(!("password_hash" in me));
    pass(name + " registration and authenticated session");
  }
  await login(admin, env.ADMIN_EMAIL, env.ADMIN_PASSWORD);
  assert.equal((await admin("admin/stats")).users, 5);
  pass("Admin login and statistics");
  await student("admin/users", "GET", null, 403);
  await student("coordinator/claims", "GET", null, 403);
  pass("Student role restrictions");
  const op = await admin(
    "admin/coordinators",
    "POST",
    { ...account("Desk"), password: initial, confirmPassword: initial },
    201,
  );
  await login(desk, mail("Desk"), initial);
  await desk("coordinator/custody", "GET", null, 403);
  await desk("users/password", "PUT", {
    currentPassword: initial,
    password: changed,
    confirmPassword: changed,
  });
  await desk("coordinator/centre-stats");
  pass("Create coordinator and enforce first password change");
  await desk("admin/users", "GET", null, 403);
  await desk("admin/claims", "GET", null, 403);
  pass("Coordinator blocked from admin APIs");
  await admin("admin/coordinators/" + op.user_id, "PATCH", {
    name: "Desk Team",
    phone: "1234567890",
  });
  assert.equal((await admin("admin/users?role=coordinator&q=Team")).total, 1);
  pass("Edit and filter coordinators");
  assert.equal((await admin("categories")).length, 9);
  pass("Category listing");
  const centre = await admin("collection-centre");
  await admin("admin/collection-centre", "PATCH", {
    ...centre,
    opening_time: "09:00",
    closing_time: "17:00",
    is_active: "1",
    building: "West Hall",
    collection_instructions: "Bring campus ID",
  });
  assert.equal((await guest("collection-centre")).building, "West Hall");
  pass("Configure common centre");
  const report = {
    item_type: "lost",
    item_name: "Azure phone",
    category_id: 1,
    location: "East arcade",
    item_date: "2026-01-01",
    description: "Blue smartphone with a dark cover.",
  };
  const lost = (await student("items", "POST", report, 201)).item_id;
  pass("Student lost report");
  const img = await sharp({
    create: { width: 60, height: 60, channels: 3, background: "blue" },
  })
    .png()
    .toBuffer();
  function upload(fields, key) {
    const f = new FormData();
    for (const [k, v] of Object.entries(fields)) f.set(k, v);
    f.set(key, new Blob([img], { type: "image/png" }), "photo.png");
    return f;
  }
  const found = (
    await staff(
      "items",
      "POST",
      upload({ ...report, item_type: "found", acknowledge: true }, "image"),
      201,
    )
  ).item_id;
  const item = await student("items/" + found);
  assert(item.image.endsWith(".webp"));
  assert.equal(item.custody_status, "awaiting_deposit");
  pass("Staff found report with photo");
  assert.equal(
    (await guest("items?item_type=found&q=Azure&category_id=1&location=East"))
      .total,
    1,
  );
  pass("Public search before receipt");
  const proof = {
    item_id: found,
    proof_description: "Distinctive scratch beneath the cover",
  };
  await student("claims", "POST", proof, 409);
  pass("Pre-deposit claim denied");
  const receive = "coordinator/items/" + found + "/receive",
    receipt = { physicalMatch: true, reporterPresent: true };
  assert.equal((await desk("coordinator/custody?queue=deposits")).total, 1);
  await desk(receive, "POST", {}, 400);
  await desk(receive, "POST", receipt);
  await desk(receive, "POST", receipt, 409);
  assert(
    (await desk("coordinator/custody?queue=storage")).rows[0].deposited_at,
  );
  pass("Physical receipt timestamp, queue and duplicate guard");
  await staff("claims", "POST", proof, 403);
  pass("Own report claim denied");
  const first = (
    await student(
      "claims",
      "POST",
      upload({ ...proof, lost_item_id: lost }, "proof_image"),
      201,
    )
  ).claim_id;
  const second = (await rival("claims", "POST", proof, 201)).claim_id;
  const other = (await third("claims", "POST", proof, 201)).claim_id;
  assert.equal((await student("claims/my-claims"))[0].claim_status, "pending");
  pass("Private proof upload, linked loss and competing claims");
  const review = (id) => "coordinator/claims/" + id;
  const evidence = review(first) + "/evidence";
  await desk(evidence);
  await rival(evidence, "GET", null, 403);
  await guest(evidence, "GET", null, 401);
  await rival("claims/" + first, "GET", null, 404);
  const [file] = await query(
    "SELECT proof_image FROM claims WHERE claim_id=" + first,
  );
  assert.equal(
    (await fetch("http://127.0.0.1:35372/uploads/claims/" + file.proof_image))
      .status,
    404,
  );
  pass("Private evidence guards and authorized review");
  await desk(review(other) + "/reject", "PATCH", {
    admin_remarks: "Wrong colour",
  });
  assert.equal(
    (await third("claims/my-claims"))[0].admin_remarks,
    "Wrong colour",
  );
  pass("Reject with reason");
  const approve = (id) => review(id) + "/approve",
    checks = { campusId: true, proofReviewed: true };
  await desk(approve(first), "PATCH", { proofReviewed: true }, 400);
  pass("Campus ID confirmation required");
  const results = await Promise.all(
    [first, second].map((id) => desk(approve(id), "PATCH", checks, 0)),
  );
  assert.deepEqual([...results].sort(), [200, 409]);
  const winner = results[0] === 200 ? first : second,
    loser = winner === first ? second : first;
  const owner = winner === first ? student : rival;
  assert.equal((await owner("claims/my-claims"))[0].claim_status, "approved");
  assert.equal(
    (await query("SELECT claim_status FROM claims WHERE claim_id=" + loser))[0]
      .claim_status,
    "pending",
  );
  if (winner === first) await desk(evidence);
  pass("Concurrent approvals yield one winner and preserve other claim");
  const complete = (id) => "coordinator/collections/" + id + "/complete",
    body = { handedOver: true };
  await student(complete(winner), "POST", body, 403);
  await staff(complete(winner), "POST", body, 403);
  pass("Student and staff handover denied");
  await desk(complete(loser), "POST", body, 409);
  await desk(complete(winner), "POST", {}, 400);
  pass("Wrong claimant and unconfirmed handover denied");
  assert.deepEqual(
    (
      await Promise.all(
        [1, 2].map(() => desk(complete(winner), "POST", body, 0)),
      )
    ).sort(),
    [200, 409],
  );
  assert((await owner("claims/my-claims"))[0].returned_at);
  pass("Concurrent handover records one return");
  await desk(evidence, "GET", null, 404);
  await third("claims", "POST", proof, 409);
  pass("Closed item rejects claims and desk evidence access ends");
  assert.equal((await desk("coordinator/custody?queue=history")).total, 2);
  assert.equal((await admin("admin/claims")).length, 3);
  assert((await admin("admin/custody/" + found)).events.length);
  pass("Coordinator returns and administrator history");
  const extra = (
    await staff("items", "POST", { ...report, item_name: "Notebook" }, 201)
  ).item_id;
  await admin("admin/items/" + extra + "/close", "PATCH", {});
  assert.equal((await admin("admin/items?q=Notebook&status=closed")).total, 1);
  pass("Admin report closure without removal");
  assert((await owner("notifications")).length);
  await owner("notifications/read-all", "PATCH", {});
  assert.equal((await owner("notifications/unread-count")).unread, 0);
  pass("Notifications and read state");
  const uid = (await third("auth/me")).user_id;
  for (const account_status of ["inactive", "active"]) {
    await admin("admin/users/" + uid + "/status", "PATCH", { account_status });
    if (account_status === "inactive")
      await third("auth/me").then((me) => assert.equal(me, null));
  }
  await login(third, mail("Third"), password);
  pass("Deactivate, invalidate session and reactivate");
  console.log(
    "Pending counters after return:",
    (await admin("admin/stats")).pending,
    (await desk("coordinator/centre-stats")).pending_claims,
  );
  assert.equal((await query("SELECT * FROM collection_codes")).length, 0);
  pass("No collection codes created");
  await flows({
    env,
    lab,
    pass,
    img,
    users: {
      Staff: password,
      Student: password,
      Desk: changed,
      Admin: env.ADMIN_PASSWORD,
    },
  });
  assert.equal(
    (
      await query(
        "SELECT COUNT(*) n FROM item_collections WHERE collection_status='completed'",
      )
    )[0].n,
    2,
  );
  pass("MySQL confirms both independent returns");
  console.log("PASS TOTAL", count);
} catch (error) {
  console.error(
    "Stopped after",
    count,
    error.code || error.name,
    error.message.match(/HTTP [0-9]+/)?.[0],
    error.message?.startsWith("locator.") ? error.message.split("\n")[0] : "",
    error.stack
      ?.split("\n")
      .filter((x) => x.includes("phaseF") && x.trim().startsWith("at ")),
  );
  process.exitCode = 1;
} finally {
  if (server && server.exitCode === null && server.signalCode === null) {
    server.kill();
    await once(server, "exit");
  }
  if (conn && verified) {
    await conn.query("SHUTDOWN").catch(() => {});
    await conn.end().catch(() => {});
  } else db.kill();
  if (existsSync(init)) unlinkSync(init);
  if (db.exitCode === null && db.signalCode === null) await once(db, "exit");
  if (
    realpathSync(lab) === lab &&
    dirname(lab) === parent &&
    lab.startsWith(join(parent, "FindIt-phaseF-"))
  )
    rmSync(lab, { recursive: true, maxRetries: 5 });
}
