export const columns =
  "user_id,name,email,phone,avatar,role,account_status,must_change_password,created_at";
export const getUser = async (q, id) =>
  (await q("SELECT " + columns + " FROM users WHERE user_id=?", [id]))[0];
