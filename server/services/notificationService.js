export const notify = (q, user, title, message, key, type = "item") =>
  q(
    "INSERT INTO notifications(user_id,title,message,notification_type,reference_type,reference_id) VALUES(?,?,?,?,?,?)",
    [user, title, message, title, type, key],
  );
