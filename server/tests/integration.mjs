import { spawn, execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, unlinkSync, existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { resolve, dirname } from "node:path";
import { mkdirSync, mkdtempSync, rmSync, realpathSync } from "node:fs";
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
mkdirSync(".lab", { recursive: true });
const parent = realpathSync(".lab");
const lab = mkdtempSync(join(parent, "integration-"));
const init = join(lab, "boot.sql");
execFileSync(
  binary,
  ["--no-defaults", "--initialize-insecure", "--datadir=" + lab, "--console"],
  { windowsHide: true, stdio: "inherit" },
);
const env = {
  ...process.env,
  NODE_ENV: "development",
  COLLECTION_KEY: secret(),
  COLLECTION_CODE_DAYS: "7",
  DEMO_COORDINATOR_PASSWORD: secret() + "Az9",
  DB_HOST: "127.0.0.1",
  DB_PORT: "35371",
  DB_NAME: "findit_test",
  DB_USER: "root",
  DB_PASSWORD: secret(),
  ADMIN_NAME: "Test Admin",
  ADMIN_EMAIL: "review@example.com",
  ADMIN_PASSWORD: secret(),
  DB_PUBLIC_KEY: join(lab, "public_key.pem"),
  CLIENT_URL: "http://127.0.0.1:35373",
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
    "--mysqlx=OFF",
    "--bind-address=127.0.0.1",
    "--port=" + env.DB_PORT,
    "--console",
  ],
  { windowsHide: true, stdio: "inherit" },
);
let conn, server;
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
      if (i === 9) throw e;
    }
  }
  assert(conn);
  unlinkSync(init);
  const sql = readFileSync("../database/schema.sql", "utf8");
  await conn.query(sql.replaceAll("findit_db", "findit_fresh"));
  assert.equal((await conn.query("SHOW TABLES"))[0].length, 13);
  for (const file of ["schema", "seed", "seed"])
    await conn.query(
      readFileSync("../database/" + file + ".sql", "utf8")
        .split("-- Phase 2")[0]
        .replaceAll("findit_db", "findit_test"),
    );
  console.log("Tables:", (await conn.query("SHOW TABLES"))[0].length);
  execFileSync(process.execPath, ["scripts/seedAdmin.js"], {
    env,
    stdio: "inherit",
  });
  for (let i = 0; i < 2; i++)
    execFileSync(process.execPath, ["scripts/seedDemo.js"], {
      env,
      stdio: "inherit",
    });
  const migration = readFileSync(
    "../database/migrations/002_collection_centre.sql",
    "utf8",
  ).replaceAll("findit_db", "findit_test");
  const originalTables = [
    "users",
    "items",
    "claims",
    "matches",
    "categories",
    "notifications",
    "favourites",
    "activity_logs",
    "sessions",
  ];
  async function counts() {
    return Promise.all(
      originalTables.map(
        async (table) =>
          (await conn.query("SELECT COUNT(*) n FROM " + table))[0][0].n,
      ),
    );
  }
  const prior = await counts();
  await conn.query(migration);
  await conn.query(migration);
  assert.deepEqual(await counts(), prior);
  assert.equal(
    (
      await conn.query(
        "SELECT COUNT(*) n FROM item_custody WHERE deposited_at IS NOT NULL",
      )
    )[0][0].n,
    0,
  );
  assert.equal(
    (await conn.query("SELECT COUNT(*) n FROM item_collections"))[0][0].n,
    0,
  );
  console.log("Migration, rerun and fresh install passed");
  for (let n = 0; n < 2; n++)
    execFileSync(process.execPath, ["scripts/seedCentre.js"], {
      env,
      stdio: "inherit",
    });
  assert.equal(
    (
      await conn.query(
        "SELECT COUNT(*) n FROM items WHERE demo_key LIKE 'centre-%'",
      )
    )[0][0].n,
    5,
  );
  server = spawn(process.execPath, [resolve("server.js")], {
    cwd: lab,
    env,
    stdio: "inherit",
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
        assert.equal(res.status, expected, path + " " + data.message);
      return expected ? data.data : res.status;
    };
  }
  const admin = session(),
    student = session(),
    staff = session(),
    guest = session();
  await guest("health");
  await guest("admin/users", "GET", null, 401);
  await guest("auth/register", "POST", {}, 403, false);
  const tag = Date.now(),
    password = "TestPassword42";
  for (const [send, role] of [
    [student, "student"],
    [staff, "staff"],
  ]) {
    const info = {
      role,
      name: "Test Person",
      email: role + tag + "@example.com",
      password,
      confirmPassword: password,
      phone: "0000000000",
    };
    await send("auth/register", "POST", { ...info, role: "admin" }, 400);
    await send("auth/register", "POST", info, 201);
    await send("auth/register", "POST", info, 409);
    await send("auth/login", "POST", info);
    assert.equal((await send("auth/me")).role, role);
  }
  await admin("auth/login", "POST", {
    email: env.ADMIN_EMAIL,
    password: env.ADMIN_PASSWORD,
  });
  const desk = session();
  const initial = secret() + "Az9",
    deskPassword = secret() + "Ab9";
  const account = {
    name: "Desk Operator",
    email: "operator@example.com",
    phone: "0000000000",
    password: initial,
    confirmPassword: initial,
  };
  await guest(
    "auth/register",
    "POST",
    { ...account, role: "coordinator" },
    400,
  );
  await student("coordinator/custody", "GET", null, 403);
  const operator = await admin("admin/coordinators", "POST", account, 201);
  await desk("auth/login", "POST", account);
  await desk("coordinator/custody", "GET", null, 403);
  await desk("users/password", "PUT", {
    currentPassword: initial,
    password: deskPassword,
    confirmPassword: deskPassword,
  });
  await desk("admin/users", "GET", null, 403);
  await desk("admin/coordinators", "POST", account, 403);
  const receipt = {
    physicalMatch: true,
    reporterPresent: true,
    item_condition: "Intact",
    storage_location: "Shelf A-02",
  };
  const legacy = (await admin("admin/claims")).find(
    (c) =>
      c.claim_status === "approved" &&
      !c.returned_at &&
      c.custody_status === "legacy_unverified",
  );
  assert(legacy);
  await desk("coordinator/items/" + legacy.item_id + "/receive", "POST", {
    ...receipt,
    reporterPresent: false,
    alreadyOnSite: true,
  });
  assert.equal(
    (await desk("coordinator/custody/" + legacy.item_id)).deposited_by,
    null,
  );
  const old = (await desk("coordinator/custody?queue=history")).rows;
  assert(old.some((i) => i.returned_at && !i.collected_at));
  assert((await guest("collection-centre")).name);
  const stats = () => desk("coordinator/centre-stats");
  const baseline = await stats();
  await student("admin/items", "GET", null, 403);
  for (const route of [
    "stats",
    "users",
    "items",
    "charts",
    "claims",
    "activity-logs",
  ])
    await admin("admin/" + route);
  for (const route of [
    "items/recent",
    "items/stats",
    "items?q=phone&category_id=1",
    "items/my-reports",
    "categories",
    "matches",
    "users/dashboard",
    "users/profile",
    "claims/my-claims",
    "notifications",
    "notifications/unread-count",
    "favourites",
  ])
    await student(route);
  await student("users/profile", "PUT", {
    name: "Updated Student",
    phone: "1234567890",
  });
  const avatar = new FormData();
  avatar.set(
    "avatar",
    new Blob([Buffer.alloc(5242881)], { type: "image/png" }),
    "large.png",
  );
  await student("users/avatar", "POST", avatar, 413);
  avatar.set(
    "avatar",
    new Blob(
      [
        await sharp({
          create: { width: 20, height: 20, channels: 3, background: "blue" },
        })
          .png()
          .toBuffer(),
      ],
      { type: "image/png" },
    ),
    "profile.png",
  );
  assert(
    (await student("users/avatar", "POST", avatar, 201)).avatar.endsWith(
      ".webp",
    ),
  );
  const report = {
    item_type: "lost",
    item_name: "Phone " + tag,
    category_id: 1,
    location: "East arcade",
    item_date: "2026-01-01",
    description: "A slim mobile with a dark screen.",
  };
  const lost = (await student("items", "POST", report, 201)).item_id;
  await student("items", "POST", report, 409);
  await student("items/" + lost, "PUT", {
    ...report,
    description: "A new public description",
  });
  await staff("items", "POST", { ...report, item_type: "found" }, 400);
  const found = (
    await staff(
      "items",
      "POST",
      { ...report, item_type: "found", acknowledge: true },
      201,
    )
  ).item_id;
  assert(
    (await student("matches/item/" + lost)).some(
      (row) => row.item_id === found && row.match_score === 100,
    ),
  );
  await student("notifications/read-all", "PATCH", {});
  assert.equal((await student("notifications/unread-count")).unread, 0);
  await student("favourites/" + found, "POST", {}, 201);
  await student("favourites/" + found, "DELETE");
  await staff("items/" + lost, "DELETE", null, 403);
  const proof = {
    item_id: found,
    proof_description: "Distinctive initials inside the back cover.",
  };
  await staff("claims", "POST", proof, 403);
  const form = new FormData();
  for (const [k, v] of Object.entries({ ...proof, lost_item_id: lost }))
    form.set(k, v);
  form.set(
    "proof_image",
    new Blob(["fake"], { type: "image/png" }),
    "fake.png",
  );
  await student("claims", "POST", form, 415);
  form.set(
    "proof_image",
    new Blob(
      [
        await sharp({
          create: { width: 10, height: 10, channels: 3, background: "orange" },
        })
          .png()
          .toBuffer(),
      ],
      { type: "image/png" },
    ),
    "real.png",
  );
  const first = (await student("claims", "POST", form, 201)).claim_id;
  await student("claims", "POST", proof, 409);
  await student("items/" + lost + "/close", "PATCH", {}, 409);
  await student("admin/claims/" + first + "/evidence", "GET", null, 403);
  await admin("admin/claims/" + first + "/evidence");
  const rival = session();
  await rival("auth/login", "POST", {
    email: "mira@example.com",
    password: "CampusDemo42",
  });
  const second = (await rival("claims", "POST", proof, 201)).claim_id;
  const pending = await guest("items/" + found);
  assert.equal(pending.custody_status, "awaiting_deposit");
  assert(pending.reference_id.startsWith("FI-"));
  await admin("admin/claims/" + first + "/approve", "PATCH", {}, 409);
  await desk("coordinator/claims/" + first + "/approve", "PATCH", {}, 409);
  await desk("coordinator/claims/" + first + "/evidence");
  const intake = "coordinator/items/" + found;
  await student(intake + "/receive", "POST", receipt, 403);
  await admin(intake + "/receive", "POST", receipt, 403);
  await desk(intake + "/receive", "POST", receipt);
  await desk(intake + "/receive", "POST", receipt, 409);
  await desk(intake + "/storage", "PATCH", { storage_location: "Locker B-03" });
  assert.equal(
    (await desk("coordinator/custody/" + found)).storage_location,
    "Locker B-03",
  );
  const codes = await Promise.all(
    [first, second].map((id) =>
      id === first
        ? admin("admin/claims/" + id + "/approve", "PATCH", {}, 0)
        : desk("coordinator/claims/" + id + "/approve", "PATCH", {}, 0),
    ),
  );
  assert.deepEqual([...codes].sort(), [200, 409]);
  assert.equal(
    (await admin("admin/claims")).filter(
      (c) => c.item_id === found && c.claim_status === "approved",
    ).length,
    1,
  );
  await admin("admin/items/" + found + "/returned", "PATCH", {}, 404);
  assert.equal((await stats()).physical_returns, baseline.physical_returns);
  const winner = codes[0] === 200 ? first : second;
  const owner = winner === first ? student : rival;
  const lookup = "claims/" + winner + "/collection",
    url = "coordinator/collections/" + winner,
    manage = "admin/collections/" + winner;
  await admin(lookup, "GET", null, 404);
  await staff(lookup, "GET", null, 404);
  let { code } = await owner(lookup);
  assert(code);
  assert(!JSON.stringify(await admin("admin/claims")).includes(code));
  await desk(url + "/verify", "POST", { code });
  await desk(url + "/complete", "POST", { code }, 400);
  await desk(
    "coordinator/collections/" + legacy.claim_id + "/verify",
    "POST",
    { code },
    409,
  );
  await conn.execute(
    "UPDATE collection_codes SET code_expires_at=NOW() WHERE current_claim=?",
    [winner],
  );
  await desk(url + "/verify", "POST", { code }, 409);
  await admin(manage + "/reissue", "POST");
  await desk(url + "/verify", "POST", { code }, 409);
  code = (await owner(lookup)).code;
  await admin(manage + "/revoke", "POST");
  await desk(url + "/verify", "POST", { code }, 409);
  await admin(manage + "/reissue", "POST");
  for (let n = 0; n < 5; n++)
    await desk(url + "/verify", "POST", { code: "invalid" }, 409);
  assert.equal((await owner(lookup)).status, "locked");
  await admin(manage + "/reissue", "POST");
  code = (await owner(lookup)).code;
  const final = {
    code,
    handedOver: true,
    correctItem: true,
    campusId: true,
    identityMatches: true,
    codeChecked: true,
    verifyLost: true,
  };
  await desk(url + "/complete", "POST", { ...final, campusId: false }, 400);
  assert.deepEqual(
    (
      await Promise.all(
        [1, 2].map(() => desk(url + "/complete", "POST", final, 0)),
      )
    ).sort(),
    [200, 409],
  );
  await desk(url + "/verify", "POST", { code }, 409);
  await owner(lookup, "GET", null, 404);
  assert.equal((await stats()).physical_returns, baseline.physical_returns + 1);
  assert.equal((await guest("items/" + found)).custody_status, "returned");
  assert(
    (await owner("notifications")).some((n) => n.title === "Item returned"),
  );
  assert(
    (await admin("admin/activity-logs")).some(
      (a) => a.action === "Storage moved",
    ),
  );
  let status;
  for (let attempt = 0; attempt < 21 && status !== 429; attempt++)
    status = await desk(url + "/verify", "POST", { code: "invalid" }, 0);
  assert.equal(status, 429);
  for (const [index, reviewer] of [admin, desk, admin, desk].entries()) {
    const item_id = (
      await staff(
        "items",
        "POST",
        {
          ...report,
          acknowledge: true,
          item_name: "Extra " + index,
          item_type: "found",
        },
        201,
      )
    ).item_id;
    await desk("coordinator/items/" + item_id + "/receive", "POST", receipt);
    const claim = (await student("claims", "POST", { ...proof, item_id }, 201))
      .claim_id;
    await reviewer(
      (reviewer === admin ? "admin" : "coordinator") +
        "/claims/" +
        claim +
        (index < 2 ? "/approve" : "/reject"),
      "PATCH",
      { admin_remarks: "Details differ" },
    );
  }
  const ownItem = (
    await staff(
      "items",
      "POST",
      {
        ...report,
        item_type: "found",
        acknowledge: true,
        item_name: "Conflict",
      },
      201,
    )
  ).item_id;
  await desk("coordinator/items/" + ownItem + "/receive", "POST", receipt);
  const ownClaim = (
    await desk("claims", "POST", { ...proof, item_id: ownItem }, 201)
  ).claim_id;
  await desk("coordinator/claims/" + ownClaim + "/approve", "PATCH", {}, 403);
  await admin("admin/users/" + operator.user_id + "/status", "PATCH", {
    account_status: "inactive",
  });
  await desk("coordinator/centre-stats", "GET", null, 401);
  console.log("Custody, verification, access and concurrency checks passed");
  assert((await guest("items/" + found)).returned_at);
  const extra = (
    await student("items", "POST", { ...report, item_name: "Books" }, 201)
  ).item_id;
  await student("items/" + extra + "/close", "PATCH", {});
  await student("users/password", "PUT", {
    currentPassword: password,
    password: "UpdatedTest42",
    confirmPassword: "UpdatedTest42",
  });
  const uid = (await student("auth/me")).user_id;
  await admin("admin/users/" + uid + "/status", "PATCH", {
    account_status: "inactive",
  });
  await student("users/profile", "GET", null, 401);
  await staff("auth/logout", "POST", {});
  await staff("users/profile", "GET", null, 401);
  console.log("Integration checks passed, simultaneous approvals:", codes);
  await (await import("./browser.mjs")).smoke(env);
} finally {
  if (server && server.exitCode === null) {
    server.kill();
    await once(server, "exit");
  }
  if (conn) {
    await conn.query("SHUTDOWN").catch(() => {});
    await conn.end().catch(() => {});
  } else db.kill();
  if (existsSync(init)) unlinkSync(init);
  if (db.exitCode === null && db.signalCode === null) await once(db, "exit");
  if (
    realpathSync(lab) === lab &&
    dirname(lab) === parent &&
    lab.startsWith(join(parent, "integration-"))
  )
    rmSync(lab, { recursive: true, maxRetries: 5 });
}
