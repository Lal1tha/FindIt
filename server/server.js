import centreRoutes from "./routes/centreRoutes.js";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env, query } from "./config/db.js";
import session from "./config/session.js";
import { prepare, directory } from "./utils/fileUtils.js";
import { identify } from "./middleware/authMiddleware.js";
import csrf from "./middleware/csrfMiddleware.js";
import errors from "./middleware/errorMiddleware.js";
import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import itemRoutes from "./routes/itemRoutes.js";
import matchRoutes from "./routes/matchRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import favouriteRoutes from "./routes/favouriteRoutes.js";
import claimRoutes from "./routes/claimRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";

const app = express();
app.use(helmet({ crossOriginResourcePolicy: { policy: "same-site" } }));
app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
app.use("/uploads/avatars", express.static(directory("avatars"), { index: false }));
// Only public report photos may be embedded across sites. Keep the default
// policy on API responses, including authenticated claim evidence.
app.use("/uploads/items", express.static(directory("items"), {
  index: false,
  setHeaders(res) {
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  },
}));
app.get("/api/health", async (req, res) => {
  await query("SELECT 1");
  res.json({ success: true, message: "Connected", data: { database: "ok" } });
});
app.use(express.json({ limit: "64kb" }), session, csrf, identify);
app.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/items", itemRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/favourites", favouriteRoutes);
app.use("/api/claims", claimRoutes);
app.use("/api", centreRoutes);
app.use("/api/admin", adminRoutes);

app.use((req, res) =>
  res.status(404).json({ success: false, message: "Not found", data: null }),
);
app.use(errors);
try {
  await prepare();
  await query("SELECT session_id FROM sessions LIMIT 0");
  if (!(await query("SELECT category_id FROM categories LIMIT 1")).length)
    throw Error("Seed categories");
  app.listen(env.PORT || 5000, () =>
    console.log("FindIt API listening on " + (env.PORT || 5000)),
  );
} catch (e) {
  console.error(
    "Check MySQL, server/.env and run schema.sql and seed.sql.",
    e.code || e.name,
  );
  process.exit(1);
}
