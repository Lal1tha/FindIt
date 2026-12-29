import { randomBytes } from "node:crypto";
import { check } from "../utils/validators.js";
export function token(req) {
  return (req.session.csrf ??= randomBytes(32).toString("hex"));
}
export default function csrf(req, res, next) {
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method))
    check(
      req.session.csrf && req.get("X-CSRF-Token") === req.session.csrf,
      "Refresh your CSRF token",
      403,
    );
  next();
}
