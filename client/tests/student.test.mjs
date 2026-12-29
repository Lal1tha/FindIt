import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import { transformSync } from "esbuild";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Routes, Route } from "react-router-dom";

// Render the real components with local fixtures instead of making network requests.
const data = globalThis.studentFixtures = {};
registerHooks({
  resolve(name, context, next) {
    if (name.startsWith(".") && context.parentURL?.includes("/src/") && !/\.\w+$/.test(name)) {
      const ext = /services|utils/.test(name) ? ".js" : ".jsx";
      return next(name + ext, context);
    }
    return next(name, context);
  },
  load(url, context, next) {
    const module = source => ({ format: "module", shortCircuit: true, source });
    if (url.endsWith("/services/api.js"))
      return module("export const useData = url => ({data:globalThis.studentFixtures[url]}), imageURL = x => x, act = () => {}, refresh = () => {};");
    if (url.endsWith("/context/AuthContext.jsx"))
      return module("export const useAuth = () => ({user:globalThis.studentFixtures.user});");
    if (url.endsWith(".svg")) return module('export default "image.svg"');
    if (url.endsWith(".jsx"))
      return module(transformSync(readFileSync(new URL(url), "utf8"), { loader:"jsx", jsx:"automatic" }).code);
    return next(url, context);
  }
});
const { default: Report } = await import("../src/components/ReportForm.jsx");
const { default: Details } = await import("../src/pages/ItemDetails.jsx");
const { default: Claims } = await import("../src/pages/MyClaims.jsx");
const { default: Proof } = await import("../src/components/ClaimForm.jsx");
const { default: Found } = await import("../src/pages/FoundItems.jsx");
const render = (component, props) => renderToStaticMarkup(
  h(MemoryRouter, { initialEntries: ["/items/1"] },
    h(Routes, {}, h(Route, { path: "/items/:id", element: h(component, props) })))
);
data.user = { role: "student" };
data["/categories"] = [{category_id:1, category_name:"Bags"}];
data["/collection-centre"] = {
  name:"Campus desk", building:"Hall A", floor_or_room:"Room 7", is_active:1,
  working_days:"Weekdays", opening_time:"09:00:00", closing_time:"16:00:00",
  deposit_instructions:"Use the front desk.", collection_instructions:"Bring your collection code. Ask for Jo."
};
const item = { item_id:1, item_name:"Bag", item_date:"2026-01-01", item_type:"found",
  status:"active", custody_status:"in_storage", deposited_at:"2026-01-02" };
const claim = { ...item, claim_id:1, created_at:item.item_date, claim_status:"approved",
  custody_status:"ready_for_collection", collection_status:"ready" };

test("only found reports show deposit details and acknowledgement", () => {
  const found = render(Report,{type:"found"});
  for (const text of ["Hall A","Room 7","Weekdays","09:00","16:00","Use the front desk.","acknowledge"])
    assert.ok(found.includes(text));
  assert.doesNotMatch(render(Report,{type:"lost"}), /Hall A|acknowledge/);
});
test("browse includes awaiting and available reports", () => {
  data["/items?item_type=found"] = { rows:[item,{...item,item_id:2,custody_status:"awaiting_deposit"}],total:2 };
  assert.match(render(Found), /Available at centre.*Awaiting deposit/s);
});
test("only physically received, open reports allow claims", () => {
  data["/claims/my-claims"] = [];
  for (const changes of [{deposited_at:null},{custody_status:"awaiting_deposit"},
    {custody_status:"legacy_unverified"},{status:"claimed"},{status:"closed"},{returned_at:"2026-01-03"}]) {
    data["/items/1"] = {...item,...changes};
    assert.match(render(Details), /disabled="">Claim Item/);
  }
  data["/items/1"] = item;
  assert.match(render(Details), /aria-expanded="false">Claim Item/);
  data["/claims/my-claims"] = [claim];
  assert.match(render(Details), /View my claim/);
  data["/items/1"] = {...item,mine:1};
  assert.doesNotMatch(render(Details), /Claim Item/);
});
test("ownership proof preserves API fields and optional evidence", () => {
  data["/items/my-reports"] = [];
  const html = render(Proof,{item});
  assert.match(html,/proof_description/);
  assert.match(html,/proof_image/);
  assert.doesNotMatch(html,/lost_item_id/);
});
test("approved pickup uses configured instructions without legacy codes", () => {
  data["/claims/my-claims"] = [claim];
  const html = render(Claims);
  assert.match(html,/Approved.*campus ID.*Ask for Jo/s);
  assert.doesNotMatch(html,/code|expir|reissue/i);
  data["/claims/my-claims"] = [{...claim,collection_status:"revoked"}];
  assert.match(render(Claims),/on hold/);
});
test("item return only marks the winning claim returned", () => {
  for (const status of ["approved","pending","rejected"]) {
    data["/claims/my-claims"] = [{...claim, claim_status:status, returned_at:"2026-01-03", admin_remarks:"Wrong colour"}];
    const html = render(Claims);
    if (status === "approved") assert.match(html,/Returned on/);
    else assert.doesNotMatch(html,/Returned on/);
    if (status === "rejected") assert.match(html,/Rejected.*Wrong colour/s);
    if (status === "pending") assert.match(html,/Pending.*Another claim/s);
  }
});

test("guests sign in while staff can claim a received item", () => {
  data["/items/1"] = item;
  data["/claims/my-claims"] = [];
  data.user = null;
  assert.match(render(Details), /href="\/login".*Log in to claim/);
  data.user = { role: "staff" };
  assert.match(render(Details), /aria-expanded="false">Claim Item/);
});
