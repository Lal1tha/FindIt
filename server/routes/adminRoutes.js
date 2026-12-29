import { Router } from "express";
import * as controller from "../controllers/adminController.js";
import { respond } from "../utils/respond.js";
import auth from "../middleware/authMiddleware.js";
import admin from "../middleware/adminMiddleware.js";
import { upload } from "../middleware/uploadMiddleware.js";

const router = Router();
router.get("/stats", auth, admin, respond(controller.stats, 200));
router.get("/charts", auth, admin, respond(controller.charts, 200));
router.get("/users", auth, admin, respond(controller.users, 200));
router.patch("/users/:id/status", auth, admin, respond(controller.status, 200));
router.get("/items", auth, admin, respond(controller.items, 200));
router.patch("/items/:id/close", auth, admin, respond(controller.finish, 200));

router.get("/claims", auth, admin, respond(controller.all, 200));
router.get("/claims/:id", auth, admin, respond(controller.detail, 200));
router.get(
  "/claims/:id/evidence",
  auth,
  admin,
  respond(controller.evidence, 200),
);
router.get("/activity-logs", auth, admin, respond(controller.logs, 200));
export default router;
