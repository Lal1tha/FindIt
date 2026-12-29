export const notes = (q, user) =>
  q(
    "SELECT * FROM notifications WHERE user_id=? ORDER BY notification_id DESC",
    [user],
  );
