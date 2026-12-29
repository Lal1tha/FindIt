import { Router } from "express";
import * as controller from "../controllers/userController.js";
import { respond } from "../utils/respond.js";
import auth from "../middleware/authMiddleware.js";
import admin from "../middleware/adminMiddleware.js";
import { upload } from "../middleware/uploadMiddleware.js";

const router = Router();
router.get("/profile", auth, respond(controller.details, 200));
router.put("/profile", auth, respond(controller.update, 200));
router.post("/avatar", auth, upload("avatar"), respond(controller.avatar, 201));
router.put("/password", auth, respond(controller.change, 200));
router.get("/dashboard", auth, respond(controller.dashboard, 200));
export default router;
