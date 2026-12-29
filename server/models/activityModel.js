export const history = (q) =>
  q(
    "SELECT a.*,u.name FROM activity_logs a LEFT JOIN users u USING(user_id) ORDER BY activity_id DESC",
  );
