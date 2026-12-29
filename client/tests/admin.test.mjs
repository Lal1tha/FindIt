import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(new URL("../../server/package.json", import.meta.url))("playwright-core");
const origin = "http://findit.test";
const date = "2026-01-01 10:30:00";
const user = { user_id: 9, name: "Taylor", role: "student", account_status: "active",
  email: "test@example.org", phone: "1234567890", created_at: date };
const item = { item_id: 8, item_name: "Green bag", description: "Canvas backpack", image: "bag.webp",
  item_type: "found", item_date: "2026-01-01", category_name: "Bags", status: "active",
  custody_status: "in_storage", deposited_at: date, reference_id: "FI-8" };
const centre = { name: "Desk", building: "West", floor_or_room: "G1", working_days: "Mon to Fri",
  location_description: "By the entrance", opening_time: "09:00:00", closing_time: "16:00:00",
  collection_instructions: "Bring campus ID", deposit_instructions: "Visit desk", is_active: 1 };

test("admin screens with local fixtures", async t => {
  const browser = await chromium.launch({channel: "msedge", headless:true});
  t.after(() => browser.close());
  const page = await browser.newPage({viewport:{width:375,height:820}});
  page.setDefaultTimeout(5000);
  const writes = [], reads = [], errors = [];
  let role = "admin";
  page.on("pageerror", e => errors.push(e.message));
  await page.route("**/*", async route => {
    const req = route.request(), url = new URL(req.url());
    if (url.origin === origin) {
      const asset = url.pathname.startsWith("/assets/") ? url.pathname : "/index.html";
      return route.fulfill({path:fileURLToPath(new URL("../dist" + asset, import.meta.url))});
    }
    const headers = {"access-control-allow-origin":origin,"access-control-allow-credentials":"true",
      "access-control-allow-methods":"GET,POST,PATCH,OPTIONS","access-control-allow-headers":"content-type,x-csrf-token"};
    if (req.method() === "OPTIONS") return route.fulfill({status:204,headers});
    const path = url.pathname.replace(/^\/api/, "");
    const reply = data => route.fulfill({headers,json:{success:true,data}});
    if (path.startsWith("/uploads/")) return route.fulfill({body:"<svg xmlns='http://www.w3.org/2000/svg'/>",contentType:"image/svg+xml"});
    if (req.method() !== "GET") {
      const body = req.postDataJSON();
      writes.push([req.method(), path, body.password ? {name:body.name} : body]);
      if (path.endsWith("/status")) user.account_status = body.account_status;
      return reply({saved:true});
    }
    reads.push(path);
    const data = {
      "/auth/me": role ? {user_id:1,name:"Alex",role} : null, "/auth/csrf-token":{token:"fixture"},
      "/admin/stats":{users:21,lost:12,found:16,pending:4,returned:7},
      "/admin/centre-stats":{in_storage:5,ready_for_collection:19},
      "/admin/users":{total:1,rows:[url.searchParams.get("role")==="coordinator" ? {...user,role:"coordinator"} : user]},
      "/categories":[{category_id:2,category_name:"Bags"}],
      "/admin/items":{total:2,rows:[item,{...item,item_id:10,item_name:"Wallet",item_type:"lost",deposited_at:null,custody_status:null}]},
      "/collection-centre":centre,
      "/admin/claims":[{...item,claim_status:"pending",claim_id:2,name:"Robin",created_at:date,
        proof_description:"Hidden detail",email:"secret@example.org",evidence:1}],
      "/admin/custody/8":{...item,events:[],custody_status:"ready_for_collection"},
    };
    return reply(Object.hasOwn(data,path) ? data[path] : []);
  });
  const go = path => page.goto(origin + "/admin" + path);
  const button = name => page.getByRole("button",{name,exact:true});
  const visible = text => page.getByText(text,{exact:true}).first().waitFor();
  const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const confirm = async name => { await button(name).click(); await button("Confirm").click(); };
  await t.test("six dashboard counts and mobile layout", async () => {
    await go("");
    for (const n of [21,12,16,4,5,7]) await visible(String(n));
    assert.equal(await page.locator(".stat").count(),6);
    await fits();
  });
  await t.test("user filtering, details and confirmed status changes", async () => {
    await go("/users");
    await visible("Taylor");
    await page.getByLabel("Name or email").fill("Taylor");
    await page.locator("select[name=role]").selectOption("student");
    await button("Search").click();
    await page.waitForURL("**/users?q=Taylor&role=student*");
    await page.getByText("Account details").click();
    await visible("Phone: 1234567890");
    await confirm("Deactivate");
    await button("Activate").waitFor();
    await confirm("Activate");
    await button("Deactivate").waitFor();
    assert.deepEqual(writes.at(-1),["PATCH","/admin/users/9/status",{account_status:"active"}]);
    await fits();
  });
  await t.test("masked coordinator onboarding and edit", async () => {
    await go("/users");
    await page.getByText("+ Create coordinator").click();
    const form = page.locator("main details form").first();
    for (const [key,value] of Object.entries({name:"Morgan",phone:"1234567890",email:"desk@example.org",
      password:"SampleOnly123",confirmPassword:"SampleOnly123"}))
      await form.locator("input[name="+key+"]").fill(value);
    assert.equal(await form.locator("input[type=password]").count(),2);
    await button("Create coordinator").click();
    await page.waitForURL("**/users?role=coordinator");
    assert.deepEqual(writes.at(-1),["POST","/admin/coordinators",{name:"Morgan"}]);
    assert.equal(await form.locator("input[name=password]").inputValue(),"");
    await page.getByText("Edit coordinator").click();
    await page.getByRole("textbox",{name:"Full name"}).fill("Taylor Smith");
    await button("Save changes").click();
    await visible("Save changes · Success");
    assert.deepEqual(writes.at(-1),["PATCH","/admin/coordinators/9",{name:"Taylor Smith",phone:"1234567890"}]);
  });
  await t.test("category report links, photographs and protected closure", async () => {
    await go("/items?view=categories");
    await visible("Bags");
    await page.getByText("View reports").click();
    await page.waitForURL("**/items?category_id=2");
    await visible("Available at centre");
    await page.getByAltText("Green bag").waitFor();
    await page.getByText("Report details").first().click();
    await visible("Canvas backpack");
    assert.equal(await button("Close report").count(),1);
    await fits();
    await confirm("Close report");
    await visible("Report closed");
    assert.equal(writes.at(-1)[1],"/admin/items/10/close");
  });
  await t.test("claim and custody history are read-only", async () => {
    await go("/claims?status=pending");
    await page.getByText(/Robin/).waitFor();
    assert.doesNotMatch(await page.locator("main").innerText(),/Hidden detail|secret@|Approve claim|Reject claim/);
    await page.getByText("View custody history").click();
    await page.getByRole("link",{name:/Green bag/}).waitFor();
    assert.doesNotMatch(await page.locator("main").innerText(),/reissue|revoke/i);
    assert.ok(!reads.some(path => path.endsWith("/evidence")));
  });
  await t.test("single centre validates hours and confirms changes", async () => {
    await go("/collection-centre");
    await page.getByLabel("Building").fill("East");
    await page.getByLabel("Closing time").fill("08:00");
    await button("Save centre settings").click();
    assert.equal(await page.locator("dialog[open]").count(),0);
    await page.getByLabel("Closing time").fill("17:30");
    await fits();
    await confirm("Save centre settings");
    await visible("Centre settings updated");
    assert.deepEqual(writes.at(-1),["PATCH","/admin/collection-centre",{...centre,building:"East",opening_time:"09:00",
      closing_time:"17:30",is_active:"1",contact_email:"",contact_phone:""}]);
  });
  await t.test("admin APIs stay inaccessible from other roles and signed-out views", async () => {
    for (role of ["student","staff","coordinator",null]) {
      reads.length = 0;
      await go("/users");
      await page.waitForURL(origin + (role ? "/dashboard" : "/login"));
      assert.ok(!reads.some(path => path.startsWith("/admin/")));
    }
  });
  assert.deepEqual(errors,[]);
});
