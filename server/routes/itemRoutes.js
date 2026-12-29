import { Router } from "express";
import * as controller from "../controllers/itemController.js";
import { respond } from "../utils/respond.js";
import auth from "../middleware/authMiddleware.js";
import admin from "../middleware/adminMiddleware.js";
import { upload } from "../middleware/uploadMiddleware.js";

const router = Router();
router.get("/", respond(controller.search, 200));
router.get("/recent", respond(controller.recent, 200));
router.get("/stats", respond(controller.totals, 200));
router.get("/my-reports", auth, respond(controller.mine, 200));
router.get("/:id", respond(controller.detail, 200));
router.post("/", auth, upload("image"), respond(controller.create, 201));
router.put("/:id", auth, upload("image"), respond(controller.edit, 200));
router.patch("/:id/close", auth, respond(controller.finish, 200));
router.delete("/:id", auth, respond(controller.archive, 200));
export default router;
