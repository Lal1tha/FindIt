import { Router } from "express";
import * as controller from "../controllers/authController.js";
import { respond } from "../utils/respond.js";
import auth from "../middleware/authMiddleware.js";
import admin from "../middleware/adminMiddleware.js";
import { upload } from "../middleware/uploadMiddleware.js";
import { rateLimit } from "express-rate-limit";
const limited = rateLimit({
  windowMs: 900000,
  limit: 30,
  message: { success: false, message: "Try again in 15 minutes", data: null },
});
const router = Router();
router.get("/csrf-token", respond(controller.csrfToken, 200));
router.get("/me", respond(controller.current, 200));
router.post("/register", limited, respond(controller.register, 201));
router.post("/login", limited, respond(controller.login, 200));
router.post("/logout", auth, respond(controller.logout, 200));
export default router;
