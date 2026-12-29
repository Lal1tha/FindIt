import { check, id, date, exists } from "../utils/validators.js";
export const open = (item) => ["active", "matched"].includes(item.status);
export const locked = async (q, key) =>
  exists(
    (
      await q(
        "SELECT * FROM items WHERE item_id=? AND deleted_at IS NULL FOR UPDATE",
        [key],
      )
    )[0],
  );
export const physical =
  "COALESCE(d.reference_id,CONCAT('FI-',YEAR(i.created_at),'-',LPAD(i.item_id,GREATEST(6,CHAR_LENGTH(i.item_id)),'0'))) AS reference_id,d.custody_status,d.deposited_at";
export const fields =
  physical +
  "," +
  "i.item_id,i.category_id,i.item_name,i.description,i.location,i.item_date,i.image,i.item_type,i.status,i.returned_at,i.created_at,c.category_name,i.user_id=? AS mine,EXISTS(SELECT 1 FROM favourites f WHERE f.user_id=? AND f.item_id=i.item_id) AS saved";
export const source =
  " FROM items i JOIN categories c USING(category_id) LEFT JOIN item_custody d ON d.item_id=i.item_id ";
export async function list(
  q,
  user,
  filters = {},
  extra = "1",
  args = [],
  paginate = false,
) {
  const conditions = ["i.deleted_at IS NULL", extra];
  check(
    Object.values(filters).every(
      (v) => typeof v === "string" || typeof v === "number",
    ),
    "Supply one value per filter",
  );
  check(
    !filters.item_type || ["lost", "found"].includes(filters.item_type),
    "Invalid report type",
  );
  check(
    !filters.status ||
      ["active", "matched", "closed", "claimed"].includes(filters.status),
    "Invalid report status",
  );
  check(
    !filters.from || !filters.to || filters.from <= filters.to,
    "Check date range",
  );
  const params = [...args];
  for (const key of ["category_id", "status", "item_type"])
    if (filters[key]) {
      conditions.push("i." + key + "=?");
      params.push(key === "category_id" ? id(filters[key]) : filters[key]);
    }
  for (const [key, op] of [
    ["from", ">="],
    ["to", "<="],
  ])
    if (filters[key]) {
      conditions.push("i.item_date " + op + " ?");
      params.push(date(filters[key]));
    }
  if (filters.location) {
    conditions.push("i.location LIKE ?");
    params.push("%" + filters.location + "%");
  }
  if (filters.q) {
    conditions.push(
      "(i.item_name LIKE ? OR i.description LIKE ? OR i.location LIKE ? OR c.category_name LIKE ? OR d.reference_id LIKE ?)",
    );
    params.push(...Array(5).fill("%" + filters.q + "%"));
  }
  const where = source + " WHERE " + conditions.join(" AND ");
  const sort =
    filters.sort === "name"
      ? "i.item_name"
      : filters.sort === "oldest"
        ? "i.created_at ASC,i.item_id ASC"
        : "i.created_at DESC,i.item_id DESC";
  let limit = "";
  if (paginate) {
    const size = Math.min(id(filters.limit || 12), 48);
    const page = id(filters.page || 1);
    limit = " LIMIT " + size + " OFFSET " + (page - 1) * size;
  }
  const rows = await q(
    "SELECT " + fields + where + " ORDER BY " + sort + limit,
    [user, user, ...params],
  );
  return paginate
    ? {
        rows,
        total: (await q("SELECT COUNT(*) total" + where, params))[0].total,
      }
    : rows;
}
export async function stats(q, user = null) {
  return (
    await q(
      "SELECT COUNT(*) total,COUNT(IF(item_type='lost' AND status IN ('active','matched'),1,NULL)) lost,COUNT(IF(item_type='found' AND status IN ('active','matched'),1,NULL)) found,COUNT(returned_at) returned FROM items WHERE deleted_at IS NULL AND (? IS NULL OR user_id=?)",
      [user, user],
    )
  )[0];
}
