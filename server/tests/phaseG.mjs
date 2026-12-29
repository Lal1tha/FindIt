// Run from server/ with node --test tests/phaseG.mjs. Never use a configured MySQL instance.
import test from "node:test";
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import {
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { chromium } from "playwright-core";
import mysql from "mysql2/promise";
import sharp from "sharp";
import bcrypt from "bcrypt";
import { createServer as vite } from "../../client/node_modules/vite/dist/node/index.js";

async function free(port) {
  const probe = createServer().listen(port, "127.0.0.1");
  await once(probe, "listening");
  await new Promise((done) => probe.close(done));
}
async function stop(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  const done = once(child, "exit");
  child.kill();
  await done;
}

test("Phase G isolated development configuration", async (t) => {
  const port = 35471;
  for (const p of [port, 5000, 5173]) await free(p);
  const root = realpathSync(tmpdir());
  const lab = mkdtempSync(join(root, "FindIt-phaseG-"));
  const data = join(lab, "data");
  const mysqld =
    process.env.MYSQLD_PATH ||
    "C:/Program Files/MySQL/MySQL Server 8.0/bin/mysqld.exe";
  const options = { windowsHide: true, cwd: lab, stdio: "ignore" };
  const secret = () => randomBytes(24).toString("hex");
  const password = secret() + "Az1";
  const dbPass = secret();
  let db,
    conn,
    verified = false,
    browser,
    api,
    ui;
  t.after(async () => {
    await browser?.close();
    await ui?.close();
    await stop(api);
    if (verified && db.exitCode === null) {
      await conn.query("SHUTDOWN").catch(() => {});
      await conn.end().catch(() => {});
      for (let i = 0; i < 50 && db.exitCode === null; i++) await wait(200);
    }
    await stop(db);
    if (
      realpathSync(lab) === lab &&
      dirname(lab) === root &&
      lab.startsWith(join(root, "FindIt-phaseG-"))
    )
      rmSync(lab, { recursive: true, maxRetries: 5 });
  });
  const args = ["--no-defaults", "--datadir=" + data, "--console"];
  execFileSync(mysqld, [...args, "--initialize-insecure"], options);
  const init = join(lab, "init.sql");
  writeFileSync(
    init,
    "ALTER USER 'root'@'localhost' IDENTIFIED BY '" + dbPass + "';\n",
  );
  db = spawn(
    mysqld,
    [
      ...args,
      "--no-monitor",
      "--mysqlx=OFF",
      "--init-file=" + init,
      "--bind-address=127.0.0.1",
      "--port=" + port,
    ],
    options,
  );
  const key = join(data, "public_key.pem");
  for (let i = 0; i < 90 && !conn; i++) {
    await wait(400);
    assert.equal(db.exitCode, null);
    try {
      conn = await mysql.createConnection({
        host: "127.0.0.1",
        port,
        user: "root",
        password: dbPass,
        multipleStatements: true,
        serverPublicKey: readFileSync(key),
      });
    } catch {
      if (i === 89) throw Error("Temporary MySQL failed to start");
    }
  }
  const query = async (sql, params = []) => (await conn.query(sql, params))[0];
  const [meta] = await query("SELECT @@datadir dir, @@port port");
  assert.equal(realpathSync(meta.dir), realpathSync(data));
  assert.equal(Number(meta.port), port);
  verified = true;
  unlinkSync(init);
  for (const file of ["schema", "seed"]) {
    const sql = readFileSync("../database/" + file + ".sql", "utf8").replaceAll(
      "findit_db",
      "findit_phase_g",
    );
    await query(sql);
  }
  assert.equal((await query("SELECT DATABASE() db"))[0].db, "findit_phase_g");
  const hash = await bcrypt.hash(password, 12);
  for (const name of [
    "admin",
    "coordinator",
    "staff",
    "owner",
    "rival",
    "other",
  ])
    await conn.execute(
      "INSERT INTO users(name,email,password_hash,phone,role) VALUES(?,?,?,'1234567890',?)",
      [
        name,
        name + "@example.org",
        hash,
        ["admin", "coordinator", "staff"].includes(name) ? name : "student",
      ],
    );
  const bind = join(lab, "loopback.cjs");
  writeFileSync(
    bind,
    "const p=require('node:net').Server.prototype, listen=p.listen; p.listen=function(port,cb){return listen.call(this,Number(port),'127.0.0.1',cb)}",
  );
  browser = await chromium.launch({
    channel: "msedge",
    headless: true,
    args: ["--host-resolver-rules=MAP localhost 127.0.0.1"],
  });
  const png = await sharp({
    create: { width: 48, height: 32, channels: 3, background: "coral" },
  })
    .png()
    .toBuffer();
  const photo = { name: "fixture.png", mimeType: "image/png", buffer: png };
  let site, base;
  async function start(host) {
    await ui?.close();
    ui = null;
    await stop(api);
    await free(5000);
    await free(5173);
    site = "http://" + host + ":5173";
    base = "http://" + host + ":5000/api";
    api = spawn(process.execPath, ["--require", bind, resolve("server.js")], {
      ...options,
      env: {
        ...process.env,
        NODE_ENV: "development",
        CLIENT_URL: site,
        DB_HOST: "127.0.0.1",
        DB_PORT: String(port),
        DB_NAME: "findit_phase_g",
        DB_USER: "root",
        DB_PASSWORD: dbPass,
        DB_PUBLIC_KEY: key,
        SESSION_SECRET: secret(),
        PORT: "5000",
      },
    });
    for (let i = 0; i < 80; i++) {
      await wait(200);
      assert.equal(api.exitCode, null);
      if (
        await fetch("http://127.0.0.1:5000/api/health")
          .then((r) => r.ok)
          .catch(() => false)
      )
        break;
      if (i === 79) throw Error("Temporary API did not start");
    }
    // Use the project's real Vite config and .env on localhost. Only override for the IP case.
    ui = await vite({
      root: resolve("../client"),
      cacheDir: join(lab, "node_modules", ".vite-" + host),
      logLevel: "error",
      server: { host: "127.0.0.1", port: 5173, strictPort: true },
      ...(host === "localhost"
        ? {}
        : { define: { "import.meta.env.VITE_API_URL": JSON.stringify(base) } }),
    });
    if (host === "localhost")
      assert.ok(
        (ui.config.env.VITE_API_URL || "http://localhost:5000/api") === base,
      );
    await ui.listen();
  }
  async function client(name) {
    const page = await browser.newPage();
    page.setDefaultTimeout(30000);
    page.setDefaultNavigationTimeout(60000);
    await page.route("**/*", (route) => {
      const origin = new URL(route.request().url()).origin;
      return [site, new URL(base).origin].includes(origin)
        ? route.continue()
        : route.abort();
    });
    async function call(path, method = "GET", data, multipart = false) {
      const headers = {};
      if (method !== "GET")
        headers["X-CSRF-Token"] = (await call("/auth/csrf-token")).token;
      const response = await page.request.fetch(base + path, {
        method,
        headers,
        ...(multipart ? { multipart: data } : { data }),
      });
      if (!response.ok()) throw Error(path + " HTTP " + response.status());
      return (await response.json()).data;
    }
    if (name)
      await call("/auth/login", "POST", {
        email: name + "@example.org",
        password,
      });
    return { page, call };
  }
  await start("localhost");
  const admin = await client("admin"),
    desk = await client("coordinator"),
    staff = await client("staff");
  const owner = await client("owner"),
    rival = await client("rival"),
    other = await client("other");
  const report = async (type) =>
    (
      await staff.call(
        "/items",
        "POST",
        {
          item_type: type,
          item_name: "Photo " + type,
          item_date: "2026-01-01",
          category_id: "1",
          location: "Library",
          description: "Public report photograph",
          acknowledge: "true",
          image: photo,
        },
        true,
      )
    ).item_id;
  const lost = await report("lost"),
    found = await report("found");
  const counts = async (expected) => {
    assert.equal((await admin.call("/admin/stats")).pending, expected);
    assert.equal(
      (await desk.call("/coordinator/centre-stats")).pending_claims,
      expected,
    );
    assert.equal(
      (await admin.call("/admin/claims")).filter((c) => c.actionable).length,
      expected,
    );
  };
  const claim = async (user) =>
    (
      await user.call(
        "/claims",
        "POST",
        {
          item_id: String(found),
          proof_description: "Distinctive private mark under the cover",
          proof_image: photo,
        },
        true,
      )
    ).claim_id;
  await desk.call("/coordinator/items/" + found + "/receive", "POST", {
    physicalMatch: true,
    reporterPresent: true,
  });
  const winner = await claim(owner);
  const evidence = "/coordinator/claims/" + winner + "/evidence";
  async function images(id) {
    const evidence = "/coordinator/claims/" + id + "/evidence";
    const [file] = await query(
      "SELECT proof_image FROM claims WHERE claim_id=?",
      [id],
    );
    const guest = await client(),
      reviewer = await client("coordinator"),
      unrelated = await client("other");
    for (const id of [lost, found]) {
      await guest.page.goto(site + "/items/" + id);
      const picture = guest.page.locator("article img");
      await picture.waitFor();
      assert.ok(
        (await picture.getAttribute("src")).startsWith(
          new URL(base).origin + "/uploads/items/",
        ),
      );
      await picture.evaluate((img) => img.decode());
      assert.equal(await picture.evaluate((img) => img.naturalWidth), 48);
    }
    const proof = await reviewer.page.request.get(base + evidence);
    assert.equal(proof.status(), 200);
    assert.match(proof.headers()["cache-control"], /private.*no-store/);
    assert.equal(proof.headers()["cross-origin-resource-policy"], "same-site");
    assert.equal((await sharp(await proof.body()).metadata()).format, "webp");
    for (const [who, status] of [
      [guest, 401],
      [unrelated, 403],
    ]) {
      assert.equal(
        (await who.page.request.get(base + evidence)).status(),
        status,
      );
      assert.equal(
        (
          await who.page.request.get(
            new URL(base).origin + "/uploads/claims/" + file.proof_image,
          )
        ).status(),
        404,
      );
    }
    for (const who of [guest, reviewer, unrelated])
      await who.page.context().close();
  }
  await t.test("localhost Vite public photos and restricted evidence", () =>
    images(winner),
  );
  await t.test("one eligible claim", () => counts(1));
  const competing = await claim(rival),
    rejected = await claim(other);
  await t.test("three competing claims", () => counts(3));
  await desk.call("/coordinator/claims/" + rejected + "/reject", "PATCH", {
    admin_remarks: "Different markings",
  });
  await t.test("rejection decreases both totals", () => counts(2));
  await desk.call("/coordinator/claims/" + winner + "/approve", "PATCH", {
    campusId: true,
    proofReviewed: true,
  });
  await t.test("approval excludes competing claims before pickup", () =>
    counts(0),
  );
  await desk.call("/coordinator/collections/" + winner + "/complete", "POST", {
    handedOver: true,
  });
  await t.test(
    "return preserves competing status and blocks evidence",
    async () => {
      await counts(0);
      const history = await admin.call("/admin/claims");
      assert.equal(history.length, 3);
      assert.equal(
        history.find((c) => c.claim_id === competing).claim_status,
        "pending",
      );
      assert.equal(
        (await desk.page.request.get(base + evidence)).status(),
        404,
      );
    },
  );
  await t.test("dashboard tiles and pending shortcuts agree", async () => {
    for (const [who, path, link] of [
      [admin, "/admin", "/admin/claims?status=pending"],
      [desk, "/coordinator/dashboard", "/coordinator/claims"],
    ]) {
      await who.page.goto(site + path);
      const tile = who.page
        .locator('main a[href="' + link + '"]')
        .filter({ hasText: /pending claims/i });
      await tile.locator("strong").waitFor();
      assert.equal(await tile.locator("strong").innerText(), "0");
      await tile.click();
      await who.page.locator("main .empty").first().waitFor();
    }
  });
  await t.test(
    "unconfirmed, closed and archived records stay out of pending totals",
    async () => {
      for (const [status, deleted, custody] of [
        ["active", null, "legacy_unverified"],
        ["closed", null, "in_storage"],
        ["active", new Date(), "in_storage"],
      ]) {
        const item = await query(
          "INSERT INTO items(user_id,category_id,item_name,description,location,item_date,item_type,status,deleted_at) VALUES(3,1,'Historical','Test report','Hall',CURDATE(),'found',?,?)",
          [status, deleted],
        );
        await query(
          "INSERT INTO item_custody(item_id,reference_id,custody_status,deposited_at) VALUES(?,?,?,?)",
          [
            item.insertId,
            "TEST-" + item.insertId,
            custody,
            custody === "in_storage" ? new Date() : null,
          ],
        );
        await query(
          "INSERT INTO claims(user_id,item_id,proof_description) VALUES(4,?,'Prior claim')",
          [item.insertId],
        );
      }
      await counts(0);
    },
  );
  await start("127.0.0.1");
  const staff2 = await client("staff"),
    desk2 = await client("coordinator"),
    owner2 = await client("owner");
  const next = (
    await staff2.call(
      "/items",
      "POST",
      {
        item_type: "found",
        item_name: "Second item",
        category_id: 1,
        location: "Room 2",
        description: "Another test item",
        item_date: "2026-01-01",
        acknowledge: true,
      },
      false,
    )
  ).item_id;
  await desk2.call("/coordinator/items/" + next + "/receive", "POST", {
    physicalMatch: true,
    reporterPresent: true,
  });
  const second = (
    await owner2.call(
      "/claims",
      "POST",
      {
        item_id: String(next),
        proof_description: "Second private photograph",
        proof_image: photo,
      },
      true,
    )
  ).claim_id;
  await t.test(
    "numeric loopback Vite public photos and restricted evidence",
    () => images(second),
  );
});
