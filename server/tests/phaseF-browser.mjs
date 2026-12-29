import { chromium } from "playwright-core";
import express from "express";
import { execFileSync } from "node:child_process";
import { join, resolve } from "node:path";
import { once } from "node:events";
import assert from "node:assert/strict";

export async function flows({ env, lab, pass, img, users }) {
  const dist = join(lab, "ui");
  const api = "http://localhost:" + env.PORT + "/api";
  execFileSync(
    process.execPath,
    ["node_modules/vite/bin/vite.js", "build", "--outDir", dist],
    {
      cwd: resolve("../client"),
      env: { ...env, VITE_API_URL: api },
      windowsHide: true,
      stdio: "ignore",
    },
  );
  pass("Temporary production frontend build");
  const app = express();
  app.use(express.static(dist));
  app.use((req, res) => res.sendFile(join(dist, "index.html")));
  const host = app.listen(35373, "127.0.0.1");
  await once(host, "listening");
  let browser;
  try {
    browser = await chromium.launch({
      channel: "msedge",
      headless: true,
      args: ["--host-resolver-rules=MAP localhost 127.0.0.1"],
    });
    const site = env.CLIENT_URL,
      errors = [];
    async function pageFor(name, width) {
      const page = await browser.newPage({ viewport: { width, height: 860 } });
      page.setDefaultTimeout(12000);
      page.on("response", (r) => {
        if (r.status() >= 400 || r.url().includes("/uploads/"))
          console.log(
            "HTTP",
            r.status(),
            new URL(r.url()).pathname.split("/").slice(0, 3).join("/"),
            r.headers()["content-type"],
          );
      });
      page.on("requestfailed", (r) =>
        console.log("Network", r.resourceType(), r.failure()?.errorText),
      );
      page.on("pageerror", () => errors.push("React error"));
      await page.route("**/*", (route) => {
        const u = new URL(route.request().url());
        return [site, new URL(api).origin].includes(u.origin) ||
          u.protocol === "blob:"
          ? route.continue()
          : route.abort();
      });
      const go = (path) =>
        page.goto(site + path, { waitUntil: "domcontentloaded" });
      const click = (text) =>
        page.getByRole("button", { name: text, exact: true }).click();
      const input = (key, value) =>
        page.locator("[name=" + key + "]").fill(value);
      const fits = async () =>
        assert(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
      const text = (value) =>
        page
          .locator("main")
          .getByText(value, { exact: true })
          .first()
          .waitFor();
      if (name) {
        await go("/login");
        await input(
          "email",
          name === "Admin" ? env.ADMIN_EMAIL : name + "@example.org",
        );
        await input("password", users[name]);
        await click("Login");
        await page.waitForURL(
          site +
            ({ Desk: "/coordinator/dashboard", Admin: "/admin" }[name] ||
              "/dashboard"),
        );
        await page.locator("main .stat, main .text-3xl").first().waitFor();
        await fits();
        pass("Browser login and dashboard " + name + " " + width + "px");
      }
      return { page, go, click, input, text, fits };
    }
    const g = await pageFor(null, 375);
    await g.go("/admin");
    await g.page.waitForURL(site + "/login");
    await g.go("/coordinator/dashboard");
    await g.page.waitForURL(site + "/login");
    pass("Protected page redirects");
    await g.go("/register");
    await g.click("Register");
    assert(await g.page.locator("form:invalid").count());
    await g.input("name", "Browser User");
    await g.input("phone", "1234567890");
    await g.input("email", "browser@example.org");
    await g.input("password", users.Student);
    await g.input("confirmPassword", users.Student);
    await g.click("Register");
    await g.page.waitForURL(site + "/login");
    pass("Registration validation and successful submission");
    const f = await pageFor("Staff", 1280),
      s = await pageFor("Student", 375),
      d = await pageFor("Desk", 375),
      a = await pageFor("Admin", 1280);
    const name = "Maroon travel bag";
    const photo = { name: "sample.png", mimeType: "image/png", buffer: img };
    async function report(p, type) {
      await p.go("/report-" + type);
      await p.input("item_name", name);
      await p.page
        .locator("[name=category_id]")
        .selectOption({ label: "Bags" });
      await p.input("location", "Campus library");
      await p.input("item_date", "2026-01-05");
      await p.input("description", "Large maroon canvas travel bag");
      await p.page.locator("[name=image]").setInputFiles(photo);
      if (type === "found") {
        await p.page
          .getByText(/West Hall/)
          .first()
          .waitFor();
        await p.page.locator("[name=acknowledge]").check();
      }
      await p.fits();
      await p.click("Submit report");
      await p.page.waitForURL(/\/items\/\d+$/);
      await p.page
        .locator("article img")
        .first()
        .waitFor({ state: "attached" });
      await p.page.waitForFunction(
        () => document.querySelector("article img")?.complete,
      );
      pass("Browser " + type + " report");
      const picture = await p.page
        .locator("article img")
        .first()
        .evaluate((el) => [el.naturalWidth, new URL(el.src).origin]);
      if (picture[0]) pass(type + " photo display");
      else {
        console.log("FAIL photo", type, picture);
        process.exitCode = 1;
      }
      return new URL(p.page.url()).pathname;
    }
    const lost = await report(s, "lost"),
      path = await report(f, "found");
    const id = path.split("/").pop();
    await s.go("/found-items");
    await s.input("q", "Maroon");
    await s.click("Search");
    await s.text(name).catch(async () => {
      console.log("Search", await s.page.locator("main h3").allTextContents());
      process.exitCode = 1;
    });
    if (await s.page.locator("article").count())
      await s.page
        .locator("article")
        .filter({ hasText: name })
        .getByRole("link")
        .first()
        .click();
    else await s.go(path);
    await s.page.waitForURL(site + path);
    assert(
      await s.page.getByRole("button", { name: "Claim Item" }).isDisabled(),
    );
    pass("Browser search, navigation and disabled claim");
    await d.go("/coordinator/deposits");
    await d.page.locator("main").getByText(name, { exact: true }).click();
    await d.input("storage_location", "Shelf B");
    await d.page.getByRole("checkbox").check();
    await d.click("Mark as received");
    await d.click("Confirm");
    await d.page.waitForURL(site + "/coordinator/storage/" + id);
    await d.page.getByText(/Storage: Shelf B/).waitFor();
    await d.fits();
    pass("Mobile coordinator receipt");
    await s.go(path);
    await s.click("Claim Item");
    await s.input(
      "proof_description",
      "Stitched purple initials inside bottom pocket",
    );
    await s.page
      .locator("[name=lost_item_id]")
      .selectOption(lost.split("/").pop());
    await s.page.locator("[name=proof_image]").setInputFiles(photo);
    await s.click("Submit claim");
    await s.page.waitForURL(site + "/my-claims");
    const card = s.page.locator("article").filter({ hasText: name });
    await card.getByText("Pending", { exact: true }).waitFor();
    pass("Mobile linked claim and pending status");
    await d.go("/coordinator/claims");
    await d.page
      .getByText(/Maroon travel bag/)
      .first()
      .click();
    await d.page.getByText(/Stitched purple/).waitFor();
    const link = d.page.getByText("Open supporting photograph");
    const href = await link.getAttribute("href");
    assert(href.startsWith(api + "/coordinator/claims/"));
    const proof = await d.page.request.get(href, { maxRedirects: 0 });
    assert.equal(proof.status(), 200);
    assert.match(proof.headers()["content-type"], /image/);
    await d.page.getByRole("checkbox").check();
    await d.click("Approve claim");
    await d.click("Confirm");
    await d.text("Physical handover");
    pass("Private image and in-person approval UI");
    await s.go("/my-claims");
    await card.getByText("Approved", { exact: true }).waitFor();
    await card.getByText(/West Hall/).waitFor();
    pass("Approved pickup instructions");
    await d.page.getByRole("checkbox").check();
    await d.click("Mark as returned");
    await d.click("Confirm");
    await d.text("Return complete");
    pass("Browser handover completion");
    await s.go("/my-claims");
    await card.getByText("Returned", { exact: true }).waitFor();
    await s.fits();
    await s.go(lost);
    await s.page.locator("article .closed").waitFor();
    pass("Returned claimant view and closed lost report");
    await s.go("/notifications");
    await s.page
      .locator("main")
      .getByText("Item returned", { exact: true })
      .first()
      .waitFor();
    pass("Return notification");
    for (const [url, selector] of [
      ["users", "Account details"],
      ["items", "Report details"],
      ["items?view=categories", "Bags"],
      ["collection-centre", "Centre name"],
      ["claims", "View custody history"],
      ["custody/history", name],
    ]) {
      await a.go("/admin/" + url);
      await a.page
        .locator("main")
        .getByText(selector, { exact: true })
        .first()
        .waitFor();
      await a.fits();
      pass("Admin browser " + url);
    }
    await a.page.setViewportSize({ width: 375, height: 812 });
    await a.go("/admin");
    await a.text("Registered users");
    await a.fits();
    pass("Mobile admin dashboard");
    let resume;
    const gate = new Promise((resolve) => (resume = resolve));
    await s.page.route(
      api + "/items/9999999",
      async (route) => {
        await gate;
        await route.continue();
      },
      { times: 1 },
    );
    await s.go("/items/9999999");
    await s.page.locator("main [role=status]").waitFor();
    resume();
    await s.text("Retry");
    await s.click("Retry");
    await s.page.getByText(/Record unavailable/).waitFor();
    pass("Loading, missing item and retry states");
    assert.deepEqual(errors, []);
    pass("No uncaught browser exceptions");
  } finally {
    await browser?.close();
    host.closeAllConnections();
    host.close();
  }
}
