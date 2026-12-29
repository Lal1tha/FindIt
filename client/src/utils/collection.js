// Older API responses lack the per-claim flag. Prefer the server decision.
export function actionablePending(claim) {
  if (claim.claim_status !== "pending") return false;
  return claim.actionable == null
    ? claim.custody_status === "in_storage" && !claim.returned_at
    : Number(claim.actionable) === 1;
}

export function available(item) {
  return item.item_type === "found" &&
    ["active", "matched"].includes(item.status) &&
    item.custody_status === "in_storage" &&
    Boolean(item.deposited_at) && !item.returned_at;
}

export function availabilityLabel(item) {
  if (item.returned_at || item.custody_status === "returned") return "Returned";
  if (item.status === "closed") return "Closed";
  if (item.status === "claimed" || item.custody_status === "ready_for_collection")
    return "Claim approved";
  if (available(item)) return "Available at centre";
  return item.custody_status === "awaiting_deposit"
    ? "Awaiting deposit" : "Receipt not confirmed";
}

// Old centre settings and notifications may still describe the retired process.
export function currentInstructions(text = "") {
  return (text || "").split(/(?<=[.!?])\s+|\n+/)
    .filter(line => !/\b(?:collection|verification|pickup|active|your|the) codes?\b|^codes?\b|\breissu\w*|\bexpir\w*/i.test(line))
    .join(" ").trim();
}
