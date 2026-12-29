export function check(condition, message = "Invalid input", status = 400) {
  if (!condition)
    throw Object.assign(new Error(message), { publicStatus: status });
}
export function field(value, label, min = 2, max = 100) {
  check(
    typeof value === "string" &&
      value.trim().length >= min &&
      value.trim().length <= max,
    label + " requires " + min + "–" + max + " characters",
  );
  return value.trim();
}
export function id(value) {
  check(
    /^[1-9]\d{0,9}$/.test(String(value)) && Number(value) <= 2147483647,
    "Invalid ID",
  );
  return Number(value);
}
export function email(value) {
  const address = field(value, "Email", 5, 254).toLowerCase();
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address), "Invalid email");
  return address;
}
export function profile({ name, phone }) {
  check(
    typeof phone === "string" && /^\+?\d{10,15}$/.test(phone),
    "Use 10–15 phone digits",
  );
  return [field(name, "Name"), phone];
}
export function password(value, confirm) {
  check(
    typeof value === "string" &&
      value.length >= 8 &&
      Buffer.byteLength(value) <= 72 &&
      /[a-zA-Z]/.test(value) &&
      /\d/.test(value),
    "Use at least eight characters with letters and digits (72 bytes maximum)",
  );
  check(value === confirm, "Passwords differ");
  return value;
}
export function date(value) {
  check(
    typeof value === "string" &&
      /^[1-9]\d{3}-\d\d-\d\d$/.test(value) &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().startsWith(value),
    "Invalid date",
  );
  return value;
}
export function exists(row) {
  check(row, "Record unavailable", 404);
  return row;
}
