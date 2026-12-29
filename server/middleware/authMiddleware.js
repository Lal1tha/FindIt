import { query } from "../config/db.js";
import { columns } from "../models/userModel.js";
import { check } from "../utils/validators.js";
export async function identify(req, res, next) {
  if (req.session.uid) {
    [req.user] = await query(
      "SELECT " +
        columns +
        " FROM users WHERE user_id=? AND session_version=? AND account_status='active'",
      [req.session.uid, req.session.version],
    );
    if (!req.user) delete req.session.uid;
  }
  if (
    req.user?.must_change_password &&
    ![
      "/api/auth/me",
      "/api/auth/logout",
      "/api/auth/csrf-token",
      "/api/users/password",
      "/api/users/profile",
      "/api/collection-centre",
    ].includes(req.path)
  ) {
    check(false, "Change your temporary password first", 403);
  }
  next();
}
export default function auth(req, res, next) {
  check(req.user, "Please log in again", 401);
  next();
}
