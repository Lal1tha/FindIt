import session from "express-session";
import mysqlStore from "express-mysql-session";
import { env, pool } from "./db.js";
const Store = mysqlStore(session);
const maxAge = Number(env.SESSION_MAX_AGE || 86400000);
export default session({
  name: "findit.sid",
  secret: env.SESSION_SECRET,
  store: new Store(
    {
      createDatabaseTable: false,
      expiration: maxAge,
    },
    pool.pool,
  ),
  saveUninitialized: false,
  resave: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    maxAge,
  },
});
