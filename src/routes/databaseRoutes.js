import { Router } from "express";

import { getDatabaseBenchmark } from "../controllers/articleBenchmarkController.js";

import {
    renderDatabaseArticles,
    renderDatabaseArticleById,
    getDatabaseArticles,
    getDatabaseArticleById,
} from "../controllers/databaseController.js";

import {
    createDatabaseArticle,
    createDatabaseArticles,
    updateDatabaseArticle,
    updateDatabaseArticles,
    replaceDatabaseArticle,
    deleteDatabaseArticle,
    deleteDatabaseArticles,
} from "../controllers/articleCrudController.js";

import {
    streamDatabaseArticles,
    countDatabaseArticles,
} from "../controllers/articleCursorController.js";

import {
    exportArticlesCsv,
    exportArticlesJson,
} from "../controllers/articleExportController.js";

import {
    getDatabaseAnalyticsSummary,
    getDatabaseCategoryAnalytics,
    getDatabaseAuthorAnalytics,
    getDatabaseContentAnalytics,
    getDatabaseDashboardAnalytics,
} from "../controllers/articleAnalyticsController.js";

import {
    requireDatabaseAuth,
    requireDatabaseAdmin,
    requireDatabaseJson,
} from "../middleware/databaseAuth.js";

import { databaseErrorHandler } from "../middleware/databaseErrorHandler.js";

const router = Router();

// REDIRECT

router.get("/", (req, res) => {
    res.redirect("/database/articles");
});

// ADMIN DASHBOARD

router.get("/admin", (req, res) => {
    if (!req.user) {
        return res.redirect("/auth/login");
    }

    if (req.user.role !== "admin") {
        return res.status(403).render("ejs/databaseError.ejs", {
            status: 403,
            message: "Administrator access required.",
        });
    }

    return res.render("ejs/databaseAdmin.ejs");
});

// HTML ROUTES

router.get("/articles", renderDatabaseArticles);

router.get("/articles/:id", renderDatabaseArticleById);

router.get("/analytics", (req, res) => {
    return res.render("ejs/databaseAnalytics.ejs");
});

// CURSOR API

router.get("/api/cursor/articles", streamDatabaseArticles);

router.get("/api/cursor/count", countDatabaseArticles);

// EXPORT API

router.get("/api/cursor/export/csv", exportArticlesCsv);

router.get("/api/cursor/export/json", exportArticlesJson);

// ANALYTICS API

router.get("/api/analytics/summary", getDatabaseAnalyticsSummary);

router.get("/api/analytics/categories", getDatabaseCategoryAnalytics);

router.get("/api/analytics/authors", getDatabaseAuthorAnalytics);

router.get("/api/analytics/content", getDatabaseContentAnalytics);

router.get("/api/analytics/dashboard", getDatabaseDashboardAnalytics);

// PERFORMANCE BENCHMARK

router.get(
    "/api/benchmark",
    requireDatabaseAuth,
    requireDatabaseAdmin,
    getDatabaseBenchmark,
);

// PERFORMANCE BENCHMARK PAGE

router.get("/benchmark", (req, res) => {
    if (!req.user) {
        return res.redirect("/auth/login");
    }

    if (req.user.role !== "admin") {
        return res.status(403).render("ejs/databaseError.ejs", {
            status: 403,
            message: "Administrator access required.",
        });
    }

    return res.render("ejs/databaseBenchmark.ejs");
});

// READ API

router.get("/api/articles", getDatabaseArticles);

router.get("/api/articles/:id", getDatabaseArticleById);

// CREATE MANY

router.post(
    "/api/articles/bulk",
    requireDatabaseAuth,
    requireDatabaseAdmin,
    requireDatabaseJson,
    createDatabaseArticles,
);

// CREATE ONE

router.post(
    "/api/articles",
    requireDatabaseAuth,
    requireDatabaseAdmin,
    requireDatabaseJson,
    createDatabaseArticle,
);

// UPDATE MANY

router.patch(
    "/api/articles/bulk",
    requireDatabaseAuth,
    requireDatabaseAdmin,
    requireDatabaseJson,
    updateDatabaseArticles,
);

// UPDATE ONE

router.patch(
    "/api/articles/:id",
    requireDatabaseAuth,
    requireDatabaseAdmin,
    requireDatabaseJson,
    updateDatabaseArticle,
);

// REPLACE ONE

router.put(
    "/api/articles/:id",
    requireDatabaseAuth,
    requireDatabaseAdmin,
    requireDatabaseJson,
    replaceDatabaseArticle,
);

// DELETE MANY

router.delete(
    "/api/articles/bulk",
    requireDatabaseAuth,
    requireDatabaseAdmin,
    requireDatabaseJson,
    deleteDatabaseArticles,
);

// DELETE ONE

router.delete(
    "/api/articles/:id",
    requireDatabaseAuth,
    requireDatabaseAdmin,
    requireDatabaseJson,
    deleteDatabaseArticle,
);

// ERROR HANDLER

router.use(databaseErrorHandler);

export default router;
