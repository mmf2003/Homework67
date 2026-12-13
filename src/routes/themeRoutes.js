import { Router } from "express";

import { setTheme } from "../controllers/themeController.js";

const router = Router();

router.post("/", setTheme);

export default router;
