import test from "node:test";
import assert from "node:assert/strict";
import { score, normalize } from "../services/matchingService.js";
import { canClaim } from "../models/claimModel.js";
const lost = {
  item_name: "Blue, PHONE",
  location: "Main Gate",
  item_type: "lost",
  item_date: "2026-01-01",
  category_id: 1,
  status: "active",
};
const found = {
  ...lost,
  item_type: "found",
  status: "matched",
  item_name: "phone blue",
  user_id: 3,
};
test("normalize punctuation, whitespace and Unicode", () =>
  assert.equal(normalize(" Café  - A! "), "café a"));
test("full score ignores token order", () =>
  assert.equal(score(lost, found).score, 100));
test("Jaccard and date decay", () =>
  assert.equal(
    score(lost, {
      ...found,
      item_name: "phone",
      location: "West",
      item_date: "2026-01-03",
    }).score,
    63,
  ));
test("date score floors at zero", () =>
  assert.equal(score(lost, { ...found, item_date: "2026-02-01" }).score, 90));
for (const change of [
  { category_id: 2 },
  { item_type: "lost" },
  { status: "claimed" },
  { status: "closed" },
  { deleted_at: "2026-02-01" },
  { item_date: "2025-12-31" },
])
  test("exclude " + JSON.stringify(change), () =>
    assert.equal(score(lost, { ...found, ...change }), null),
  );
test("claim eligibility", () => {
  assert.throws(() => canClaim(found, 3));
  assert.throws(() => canClaim(lost, 2));
  assert.throws(() => canClaim({ ...found, status: "closed" }, 2));
  canClaim(found, 2);
});
