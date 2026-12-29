import { Router } from "express";
import * as controller from "../controllers/categoryController.js";
import { respond } from "../utils/respond.js";
import auth from "../middleware/authMiddleware.js";
import admin from "../middleware/adminMiddleware.js";
import { upload } from "../middleware/uploadMiddleware.js";

const router = Router();
router.get("/", respond(controller.all, 200));
export default router;
