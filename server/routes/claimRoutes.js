import { Router } from "express";
import * as controller from "../controllers/claimController.js";
import { respond } from "../utils/respond.js";
import auth from "../middleware/authMiddleware.js";
import admin from "../middleware/adminMiddleware.js";
import { upload } from "../middleware/uploadMiddleware.js";

const router = Router();
router.get("/my-claims", auth, respond(controller.mine, 200));
router.get("/:id", auth, respond(controller.one, 200));
router.post("/", auth, upload("proof_image"), respond(controller.create, 201));
export default router;
