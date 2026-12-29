import express from "express";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import path from "node:path";
export async function smoke(env) {
  const app = express();
  app.use(express.static("../client/dist"));
  app.use((req, res) =>
    res.sendFile(path.resolve("../client/dist/index.html")),
  );
  const host = app.listen(35373, "127.0.0.1");
  let browser;
  try {
    browser = await chromium.launch({ channel: "msedge", headless: true });
    const page = await browser.newPage();
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400) console.log(r.status(), r.url());
    });
    await page.route("http://localhost:5000/**", (r) =>
      r.continue({
        url: r.request().url().replace("localhost:5000", "127.0.0.1:35372"),
      }),
    );
    const site = "http://127.0.0.1:35373";
    async function check(route, width) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(site + route, { waitUntil: "networkidle" });
      const text = await page.locator("body").innerText();
      if (!text || errors.length || text.includes("Unable to reach"))
        console.log(route, "Page render error");
      assert(
        !errors.length && text.length > 40 && !text.includes("Unable to reach"),
      );
      const excess = await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      assert(excess <= 1, route + " overflows at " + width + " by " + excess);
      console.log("Rendered", route, width);
    }
    for (const w of [1440, 768, 375]) {
      await check("/", w);
      await page.locator("article").first().waitFor();
    }
    for (const route of [
      "/collection-centre",
      "/lost-items",
      "/found-items",
      "/register",
      "/about",
      "/items/1",
      "/search",
      "/login",
    ])
      await check(route, 375);
    async function login(email, password, route) {
      await page.locator("[name=email]").fill(email);
      await page.locator("[name=password]").fill(password);
      await page.locator("form button.primary").click();
      await page.waitForURL(site + route);
    }
    await login("asha@example.com", "CampusDemo42", "/dashboard");
    for (const route of [
      "/dashboard",
      "/profile",
      "/report-lost",
      "/report-found",
      "/my-reports",
      "/my-claims",
      "/matches",
      "/notifications",
      "/favourites",
    ]) {
      await check(route, 375);
      assert(page.url().endsWith(route));
    }
    await page.context().clearCookies();
    await check("/login", 1280);
    await login(env.ADMIN_EMAIL, env.ADMIN_PASSWORD, "/admin");
    for (const route of [
      "/admin",
      "/admin/collection-centre",
      "/admin/custody/all",
      "/admin/users",
      "/admin/claims",
      "/admin/items",
      "/admin/activity-logs",
    ]) {
      await check(route, 375);
      assert(page.url().endsWith(route));
    }
    await page.context().clearCookies();
    await check("/login", 375);
    await login("desk@example.com", env.DEMO_COORDINATOR_PASSWORD, "/profile");
    const next = env.DEMO_COORDINATOR_PASSWORD + "X";
    await page
      .locator("[name=currentPassword]")
      .fill(env.DEMO_COORDINATOR_PASSWORD);
    await page.locator("[name=password]").fill(next);
    await page.locator("[name=confirmPassword]").fill(next);
    await page.locator("form button.primary").click();
    await page.waitForURL(site + "/coordinator/dashboard");
    for (const route of [
      "dashboard",
      "claims",
      "storage",
      "history",
      "deposits",
      "collections",
    ]) {
      await check("/coordinator/" + route, 375);
      assert(page.url().endsWith("/" + route));
    }
    await page.locator("main a.panel").first().click();
    await page.getByRole("button", { name: "Verify code" }).waitFor();
    await check("/coordinator/deposits", 1280);
    await page.locator("main a.panel").first().click();
    await page.getByLabel("Storage location").waitFor();
    await page.context().clearCookies();
    await check("/login", 375);
    await login("desk@example.com", next, "/coordinator/dashboard");
    await page.context().clearCookies();
    await check("/login", 375);
    await login("owner@example.com", "CampusDemo42", "/dashboard");
    await check("/my-claims", 375);
    await page
      .getByRole("button", { name: "Show collection code" })
      .first()
      .click();
    await page.locator("strong.tracking-widest").first().waitFor();
    await check("/report-found", 375);
    assert(
      await page.locator("[name=acknowledge]").evaluate((el) => el.required),
    );
    // Exercise a real handover via separate signed-in roles on the temporary site.
    async function switchUser(email, password, route = "/dashboard") {
      await page.context().clearCookies();
      await page.goto(site + "/login", { waitUntil: "networkidle" });
      await login(email, password, route);
    }
    const go = (route) => page.goto(site + route, { waitUntil: "networkidle" });
    const click = (label) =>
      page.getByRole("button", { name: label, exact: true }).click();
    const input = (name, value) =>
      page.locator('[name="' + name + '"]').fill(value);
    const itemName = "Black backpack · desk walkthrough";
    await switchUser("finder@example.com", "CampusDemo42");
    await go("/report-found");
    await input("item_name", itemName);
    await page.locator("[name=category_id]").selectOption({ label: "Bags" });
    await input("description", "Found by the east entrance.");
    await input("location", "Campus library");
    await input("item_date", "2026-01-01");
    await page.locator("[name=acknowledge]").check();
    await click("Submit report");
    await page.waitForURL(/\/items\/\d+$/);
    const detailPath = new URL(page.url()).pathname;
    const ref = await page
      .locator("article small")
      .filter({ hasText: /FI-/ })
      .innerText();
    assert(/^FI-\d{4}-\d+$/.test(ref));
    await switchUser("desk@example.com", next, "/coordinator/dashboard");
    await go("/coordinator/deposits?q=" + ref);
    await page.getByText(itemName, { exact: true }).click();
    await input("storage_location", "Shelf A-02");
    await input("item_condition", "Good");
    await page.locator("[name=physicalMatch]").check();
    await page.locator("[name=reporterPresent]").check();
    await click("Review receipt");
    await click("Confirm receipt");
    await click("Confirm");
    await page.getByText("in storage", { exact: true }).waitFor();
    await switchUser("owner@example.com", "CampusDemo42");
    await go("/found-items?q=" + encodeURIComponent(itemName));
    await page.getByText(itemName, { exact: true }).waitFor();
    await go(detailPath);
    await input(
      "proof_description",
      "Fictional unique feature for the simulated return.",
    );
    await click("Submit Claim");
    await page.waitForURL(site + "/my-claims");
    await switchUser("desk@example.com", next, "/coordinator/dashboard");
    await go("/coordinator/claims");
    const row = page.locator("article").filter({ hasText: itemName });
    await row.getByRole("button", { name: "Approve", exact: true }).click();
    await click("Confirm");
    await row.waitFor({ state: "detached" });
    await switchUser("owner@example.com", "CampusDemo42");
    await go("/my-claims");
    await row.getByRole("button", { name: "Show collection code" }).click();
    const authorization = await row
      .locator("strong.tracking-widest")
      .innerText();
    await switchUser("desk@example.com", next, "/coordinator/dashboard");
    await go("/coordinator/collections?q=" + ref);
    await page.getByText(itemName, { exact: true }).click();
    await page.getByLabel("Collection code").fill(authorization);
    await click("Verify code");
    await page.getByText("Code verified", { exact: true }).first().waitFor();
    const boxes = page.locator("main input[type=checkbox]");
    await boxes.first().waitFor();
    for (const box of await boxes.all()) await box.check();
    await click("Complete handover");
    await click("Confirm");
    await page.getByText("returned", { exact: true }).waitFor();
    await go("/coordinator/history?q=" + ref);
    await page.getByText(itemName, { exact: true }).waitFor();
    console.log("Browser backpack handover passed");
    assert.equal(errors.length, 0);
  } finally {
    await browser?.close();
    host.close();
  }
}
