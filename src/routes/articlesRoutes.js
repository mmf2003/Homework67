import { Router } from "express";

import {
    getArticles,
    getArticleById,
    createArticle,
    updateArticle,
    deleteArticle,
} from "../controllers/articlesController.js";

import { requireRole } from "../middleware/requireRole.js";
import { validateId } from "../middleware/validateId.js";

const router = Router();

// Public routes.
router.get("/", getArticles);

router.get("/:articleId", validateId("articleId"), getArticleById);

// Administrator routes.
router.post("/", requireRole("admin"), createArticle);

router.put(
    "/:articleId",
    requireRole("admin"),
    validateId("articleId"),
    updateArticle,
);

router.delete(
    "/:articleId",
    requireRole("admin"),
    validateId("articleId"),
    deleteArticle,
);

export default router;
