import {
  check,
  field,
  exists,
  email,
  profile,
  password,
} from "../utils/validators.js";
import { log } from "./activityService.js";
import bcrypt from "bcrypt";
export async function centre(q, active = false) {
  const row = exists(
    (await q("SELECT * FROM collection_centres WHERE id=1"))[0],
  );
  check(
    !active || row.is_active,
    "Centre is currently closed for operations",
    409,
  );
  return row;
}
export function instructions(c) {
  return [
    c.name,
    c.building,
    c.floor_or_room,
    c.working_days,
    c.opening_time.slice(0, 5) + "–" + c.closing_time.slice(0, 5),
  ].join(" · ");
}
export async function settings(q, actor, b) {
  const keys = [
    "name",
    "building",
    "floor_or_room",
    "location_description",
    "working_days",
    "deposit_instructions",
    "collection_instructions",
  ];
  const values = keys.map((k) =>
    field(
      b[k],
      k,
      1,
      k.endsWith("instructions")
        ? 1500
        : k === "location_description"
          ? 500
          : 100,
    ),
  );
  check(
    [b.opening_time, b.closing_time].every(
      (v) => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v),
    ) && b.opening_time < b.closing_time,
    "Check opening hours",
  );
  check(
    !b.contact_phone || /^\+?\d{10,15}$/.test(b.contact_phone),
    "Check public phone",
  );
  check(["0", "1", true, false].includes(b.is_active), "Choose active status");
  await q(
    "UPDATE collection_centres SET " +
      keys.map((k) => k + "=?").join(",") +
      ",opening_time=?,closing_time=?,contact_email=?,contact_phone=?,is_active=? WHERE id=1",
    [
      ...values,
      b.opening_time,
      b.closing_time,
      b.contact_email ? email(b.contact_email) : null,
      b.contact_phone || null,
      Number(b.is_active),
    ],
  );
  await log(q, actor, "Updated centre settings", "centre", 1);
  return centre(q);
}
export async function createCoordinator(q, actor, b) {
  const [name, phone] = profile(b),
    pass = password(b.password, b.confirmPassword);
  check(
    pass.length >= 12 && /[A-Z]/.test(pass) && /[a-z]/.test(pass),
    "Use 12+ characters including uppercase, lowercase and digits",
  );
  const result = await q(
    "INSERT INTO users(name,phone,email,password_hash,role,must_change_password) VALUES(?,?,?,?,'coordinator',1)",
    [name, phone, email(b.email), await bcrypt.hash(pass, 12)],
  );
  await log(q, actor, "Coordinator created", "user", result.insertId);
  return { user_id: result.insertId };
}
