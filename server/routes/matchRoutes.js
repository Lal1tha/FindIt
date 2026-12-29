import { Router } from "express";
import * as controller from "../controllers/matchController.js";
import { respond } from "../utils/respond.js";
import auth from "../middleware/authMiddleware.js";
import admin from "../middleware/adminMiddleware.js";
import { upload } from "../middleware/uploadMiddleware.js";

const router = Router();
router.get("/", auth, respond(controller.mine, 200));
router.get("/item/:id", auth, respond(controller.byItem, 200));
export default router;
