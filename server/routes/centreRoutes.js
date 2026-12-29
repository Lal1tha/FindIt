import { Router } from "express";
import auth from "../middleware/authMiddleware.js";
import admin from "../middleware/adminMiddleware.js";
import { respond } from "../utils/respond.js";
import { query, transaction } from "../config/db.js";
import { check, exists, id, profile } from "../utils/validators.js";
import {
  centre,
  settings,
  createCoordinator,
} from "../services/centreService.js";
import { records, overview } from "../models/centreModel.js";
import { claims } from "../models/claimModel.js";
import { receive, move } from "../services/custodyService.js";
import { complete } from "../services/collectionService.js";
import { log } from "../services/activityService.js";
import * as review from "../controllers/adminController.js";
const router = Router();
function coordinator(req, res, next) {
  check(req.user.role === "coordinator", "Coordinator access required", 403);
  next();
}
const action = (fn) =>
  respond(
    (req) =>
      transaction((q) =>
        fn(q, req.user.user_id, id(req.params.id), req.body || {}),
      ),
    200,
  );
router.get(
  "/collection-centre",
  respond(() => centre(query), 200),
);
router.patch(
  "/admin/collection-centre",
  auth,
  admin,
  respond(
    (req) => transaction((q) => settings(q, req.user.user_id, req.body || {})),
    200,
  ),
);
router.post(
  "/admin/coordinators",
  auth,
  admin,
  respond(
    (req) =>
      transaction((q) =>
        createCoordinator(q, req.user.user_id, req.body || {}),
      ),
    201,
  ),
);
router.patch(
  "/admin/coordinators/:id",
  auth,
  admin,
  action(async (q, actor, key, b) => {
    exists(
      (
        await q(
          "UPDATE users SET name=?,phone=? WHERE user_id=? AND role='coordinator'",
          [...profile(b), key],
        )
      ).affectedRows,
    );
    await log(q, actor, "Coordinator details changed", "user", key);
  }),
);
for (const [role, guard] of [
  ["admin", admin],
  ["coordinator", coordinator],
]) {
  router.get(
    "/" + role + "/centre-stats",
    auth,
    guard,
    respond(() => overview(query), 200),
  );
  router.get(
    "/" + role + "/custody",
    auth,
    guard,
    respond((req) => records(query, req.query), 200),
  );
  router.get(
    "/" + role + "/custody/:id",
    auth,
    guard,
    respond((req) => records(query, {}, id(req.params.id)), 200),
  );
}
router.post(
  "/coordinator/items/:id/receive",
  auth,
  coordinator,
  action(receive),
);
router.patch("/coordinator/items/:id/storage", auth, coordinator, action(move));
router.get(
  "/coordinator/claims",
  auth,
  coordinator,
  respond((req) => claims(query, null, null, req.user.user_id), 200),
);
router.get(
  "/coordinator/claims/:id",
  auth,
  coordinator,
  respond(
    async (req) =>
      exists(
        (await claims(query, null, id(req.params.id), req.user.user_id))[0],
      ),
    200,
  ),
);
router.get(
  "/coordinator/claims/:id/evidence",
  auth,
  coordinator,
  respond(review.evidence, 200),
);
for (const name of ["approve", "reject"])
  router.patch(
    "/coordinator/claims/:id/" + name,
    auth,
    coordinator,
    respond(review[name], 200),
  );
router.post("/coordinator/collections/:id/complete", auth, coordinator, action(complete));
export default router;
