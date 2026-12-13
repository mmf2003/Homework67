import { Router } from "express";

import { getProtectedResource } from "../controllers/protectedController.js";

import { requireAuth } from "../middleware/requireAuth.js";

const router = Router();

// Protected route.
router.get("/", requireAuth, getProtectedResource);

export default router;
