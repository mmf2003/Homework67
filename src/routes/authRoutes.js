import { Router } from "express";

import {
    getRegisterPage,
    register,
    getLoginPage,
    login,
    getProfile,
    getMe,
    getAdmin,
    logout,
} from "../controllers/authController.js";

import { requireAuth, requirePageAuth } from "../middleware/requireAuth.js";

import { requireRole } from "../middleware/requireRole.js";

const router = Router();

// Registration.
router.get("/register", getRegisterPage);
router.post("/register", register);

// Login.
router.get("/login", getLoginPage);
router.post("/login", login);

// Protected profile.
router.get("/profile", requirePageAuth, getProfile);

// Current authenticated user.
router.get("/me", requireAuth, getMe);

// Administrator route.
router.get("/admin", requireRole("admin"), getAdmin);

// Logout.
router.post("/logout", logout);

export default router;
