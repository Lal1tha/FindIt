export const normalize = (value) =>
  value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
function similarity(a, b) {
  const left = new Set(normalize(a).split(" ").filter(Boolean)),
    right = new Set(normalize(b).split(" ").filter(Boolean));
  const shared = [...left].filter((word) => right.has(word)).length;
  return shared / new Set([...left, ...right]).size || 0;
}
export function score(lost, found) {
  if (
    lost.item_type !== "lost" ||
    found.item_type !== "found" ||
    lost.category_id !== found.category_id ||
    ![lost, found].every(
      (i) => !i.deleted_at && ["active", "matched"].includes(i.status),
    )
  )
    return null;
  const days =
    (Date.parse(found.item_date) - Date.parse(lost.item_date)) / 86400000;
  if (!(days >= 0)) return null;
  const name = Math.round(30 * similarity(lost.item_name, found.item_name));
  const location = Math.round(20 * similarity(lost.location, found.location));
  const date = Math.max(0, 10 - days);
  return {
    score: 40 + name + location + date,
    details:
      "Category +40 · Name +" +
      name +
      " · Location +" +
      location +
      " · Date +" +
      date,
  };
}
