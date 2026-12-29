import { Router } from "express";
import * as controller from "../controllers/notificationController.js";
import { respond } from "../utils/respond.js";
import auth from "../middleware/authMiddleware.js";
import admin from "../middleware/adminMiddleware.js";
import { upload } from "../middleware/uploadMiddleware.js";

const router = Router();
router.get("/", auth, respond(controller.all, 200));
router.get("/unread-count", auth, respond(controller.unread, 200));
router.patch("/read-all", auth, respond(controller.markAll, 200));
router.patch("/:id/read", auth, respond(controller.mark, 200));
export default router;
