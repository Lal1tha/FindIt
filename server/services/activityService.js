export const log = (q, user, action, type, key) =>
  q(
    "INSERT INTO activity_logs(user_id,action,entity_type,entity_id,description) VALUES(?,?,?,?,?)",
    [user, action, type, key, `${action} · ${type} #${key}`],
  );
