import { Router } from "express";

import {
    getUsers,
    getUserById,
    createUser,
    updateUser,
    deleteUser,
} from "../controllers/usersController.js";

import { requireRole } from "../middleware/requireRole.js";
import { validateId } from "../middleware/validateId.js";

const router = Router();

// Public routes.
router.get("/", getUsers);

router.get("/:userId", validateId("userId"), getUserById);

// Administrator routes.
router.post("/", requireRole("admin"), createUser);

router.put("/:userId", requireRole("admin"), validateId("userId"), updateUser);

router.delete(
    "/:userId",
    requireRole("admin"),
    validateId("userId"),
    deleteUser,
);

export default router;
