import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

// Use the project's existing browser test dependency. No server process is started.
const { chromium } = createRequire(new URL("../../server/package.json", import.meta.url))("playwright-core");
const origin = "http://findit.test";
const date = "2026-01-02 08:30:00";
const pending = {
  item_id: 8, item_name: "Blue backpack", claim_id: 11, name: "Sam", user_id: 4,
  claim_status: "pending", created_at: date, custody_status: "in_storage",
  reference_id: "FI-8", proof_description: "Hidden pocket inside lining",
  evidence: 1, lost_item_id: 42, lost_name: "Missing bag",
};

test("coordinator desk with intercepted API responses", async t => {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
  page.setDefaultTimeout(4000);
  let role = "coordinator", claim = { ...pending };
  const errors = [], writes = [], reads = [];
  page.on("pageerror", e => errors.push(e.message));
  const row = {
    item_id: 8, item_name: "Blue backpack", item_date: "2026-01-02", status: "active",
    custody_status: "awaiting_deposit", location: "Library", category_name: "Bags",
    reporter: "Lee", reference_id: "FI-8", events: [
      { action: "Claim submitted", description: "Claim submitted - claim #12", name: "Jo", created_at: date },
    ],
  };
  await page.route("**/*", async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin === origin) {
      const asset = url.pathname.startsWith("/assets/") ? url.pathname : "/index.html";
      return route.fulfill({ path: fileURLToPath(new URL("../dist" + asset, import.meta.url)) });
    }
    const path = url.pathname.replace(/^\/api/, "");
    const headers = {
      "access-control-allow-origin": origin, "access-control-allow-credentials": "true",
      "access-control-allow-methods": "GET,POST,PATCH,OPTIONS",
      "access-control-allow-headers": "content-type,x-csrf-token",
    };
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    const reply = data => route.fulfill({ headers, json: { success: true, data } });
    if (path.startsWith("/uploads/")) return route.fulfill({ body: "<svg xmlns='http://www.w3.org/2000/svg'/>", contentType:"image/svg+xml" });
    if (req.method() !== "GET") {
      writes.push([req.method(), path, req.postDataJSON()]);
      if (path.endsWith("/receive")) Object.assign(row, { deposited_at: date, custody_status: "in_storage", receiver: "Desk" });
      if (path.endsWith("/approve")) {
        Object.assign(claim, { claim_status: "approved", custody_status: "ready_for_collection", collection_status: "ready" });
        Object.assign(row, { status: "claimed", claim_id: 11, custody_status: claim.custody_status, collection_status: "ready" });
      }
      if (path.endsWith("/complete")) Object.assign(row, { returned_at: date, collected_at: date, custody_status: "returned", status: "closed" });
      return reply({ saved: true });
    }
    reads.push(path);
    const responses = {
      "/auth/me": role ? { role, user_id: 1, name: "Desk" } : null,
      "/auth/csrf-token": { token: "fixture" }, "/notifications": [],
      "/coordinator/centre-stats": { awaiting_deposit: 17, in_storage: 6, ready_for_collection: 2, physical_returns: 23 },
      "/coordinator/claims": [claim], "/coordinator/claims/11": claim,
      "/coordinator/custody": { rows: [row], total: 1 }, "/coordinator/custody/8": row,
      "/items/8": { ...row, image: "bag.webp", description: "Canvas with red straps" },
    };
    return reply(Object.hasOwn(responses, path) ? responses[path] : []);
  });
  const go = path => page.goto(origin + "/coordinator/" + path);
  const button = name => page.getByRole("button", { name, exact: true });
  const visible = text => page.getByText(text, { exact: true }).first().waitFor();
  const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const confirm = async name => {
    await button(name).click();
    await button("Confirm").click();
  };
  await t.test("mobile dashboard uses live totals and exposes no proof", async () => {
    await go("dashboard");
    for (const value of ["17", "8", "1", "0", "23"]) await visible(value);
    await fits();
    assert.doesNotMatch(await page.locator("main").innerText(), /Hidden pocket|verification code/i);
  });
  await t.test("receipt requires physical confirmation and accepts optional fields", async () => {
    await go("deposits/8");
    await visible("Canvas with red straps");
    await page.getByAltText("Blue backpack").waitFor();
    await button("Mark as received").click();
    assert.equal(writes.length, 0);
    await page.getByRole("checkbox").check();
    await button("Mark as received").click();
    await button("Cancel").click();
    assert.equal(writes.length, 0);
    await confirm("Mark as received");
    await page.waitForURL("**/storage/8");
    await page.getByText(/Received .*by Desk/).waitFor();
    assert.deepEqual(writes.at(-1), ["POST", "/coordinator/items/8/receive", {
      physicalMatch:true, reporterPresent:true, alreadyOnSite:false, storage_location:"", item_condition:"",
    }]);
    await fits();
  });
  await t.test("reject with a reason and show the correct private evidence link", async () => {
    await go("claims/11");
    await visible(claim.proof_description);
    assert.match(await page.getByText("Open supporting photograph").getAttribute("href"), /coordinator\/claims\/11\/evidence$/);
    assert.equal(await page.getByText(/Linked lost report/).getAttribute("href"), "/items/42");
    await page.locator("summary").filter({hasText:"Reject claim"}).click();
    await page.getByLabel("Reason shown to the claimant").fill("Wrong lining");
    await confirm("Reject claim");
    await page.waitForURL("**/coordinator/claims");
    assert.deepEqual(writes.at(-1), ["PATCH", "/coordinator/claims/11/reject", {admin_remarks:"Wrong lining"}]);
  });
  await t.test("approval requires in-person checks and keeps proof until pickup", async () => {
    await go("claims/11");
    await button("Approve claim").click();
    assert.equal(await page.locator("dialog[open]").count(), 0);
    await page.getByRole("checkbox").check();
    await confirm("Approve claim");
    await visible("Physical handover");
    assert.deepEqual(writes.at(-1), ["PATCH", "/coordinator/claims/11/approve", {campusId:true, proofReviewed:true}]);
    await go("collections");
    await page.getByText(/Blue backpack .*#11/).click();
    await visible(claim.proof_description);
    await page.getByText(/Claim history/).click();
    await visible("Claim submitted - claim #12");
    await fits();
  });
  await t.test("wrong winner and revoked pickup cannot be returned", async () => {
    for (const change of [{claim_id: 12}, {claim_id:11, collection_status:"revoked"}]) {
      Object.assign(row, change);
      await go("claims/11");
      await page.getByText(/Pickup is on hold/).waitFor();
      assert.equal(await button("Mark as returned").count(), 0);
    }
    row.collection_status = "ready";
  });
  await t.test("one handover, then read-only return history", async () => {
    await page.setViewportSize({width:1280,height:850});
    await go("claims/11");
    await visible("Physical handover");
    await page.getByRole("checkbox").check();
    await confirm("Mark as returned");
    await visible("Return complete");
    assert.deepEqual(writes.at(-1), ["POST", "/coordinator/collections/11/complete", {campusId:true, proofReviewed:true, handedOver:true}]);
    await go("claims/11");
    await visible("Return complete");
    assert.equal(await button("Mark as returned").count(), 0);
    assert.equal(writes.filter(x => x[1].endsWith("/complete")).length, 1);
    await fits();
  });
  await t.test("unauthorized views never request coordinator data", async () => {
    for (role of ["student", "staff", "admin", null]) {
      reads.length = 0;
      await go("claims/11");
      await page.waitForURL(origin + (role ? "/dashboard" : "/login"));
      assert.ok(!reads.some(path => path.startsWith("/coordinator/")));
    }
  });
  assert.deepEqual(errors, []);
});
