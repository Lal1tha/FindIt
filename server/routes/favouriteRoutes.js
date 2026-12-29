import { Router } from "express";
import * as controller from "../controllers/favouriteController.js";
import { respond } from "../utils/respond.js";
import auth from "../middleware/authMiddleware.js";
import admin from "../middleware/adminMiddleware.js";
import { upload } from "../middleware/uploadMiddleware.js";

const router = Router();
router.get("/", auth, respond(controller.all, 200));
router.post("/:itemId", auth, respond(controller.add, 201));
router.delete("/:itemId", auth, respond(controller.remove, 200));
export default router;
