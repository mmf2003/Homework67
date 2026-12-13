import {
    getFilteredArticles,
    getArticleById,
} from "../services/articleService.js";

import { ApiError } from "../utils/ApiError.js";

function isValidArticleId(rawId) {
    const id = Number(rawId);

    return /^\d+$/.test(rawId) && Number.isSafeInteger(id) && id > 0;
}

function renderDatabaseError(res, status, message) {
    return res.status(status).render("ejs/databaseError.ejs", {
        status,
        message,
    });
}

function buildPageUrl(filters, page) {
    const params = new URLSearchParams();

    if (filters.search) {
        params.set("search", filters.search);
    }

    if (filters.category) {
        params.set("category", filters.category);
    }

    if (filters.author) {
        params.set("author", filters.author);
    }

    params.set("sort", filters.sort);
    params.set("limit", String(filters.limit));
    params.set("page", String(page));

    return `/database/articles?${params.toString()}`;
}

// HTML: ARTICLES LIST
export async function renderDatabaseArticles(req, res) {
    try {
        // HTML pages require complete documents.
        const { fields, ...query } = req.query ?? {};

        const result = await getFilteredArticles(query);

        return res.render("ejs/database.ejs", {
            ...result,

            totalArticles: result.pagination.totalArticles,

            buildPageUrl: (page) => buildPageUrl(result.filters, page),
        });
    } catch (error) {
        console.error("Failed to fetch articles:", error.message);

        return renderDatabaseError(
            res,
            500,
            "Failed to fetch articles from database.",
        );
    }
}

// HTML: ARTICLE DETAILS
export async function renderDatabaseArticleById(req, res) {
    try {
        const rawId = req.params.id;

        if (!isValidArticleId(rawId)) {
            return renderDatabaseError(res, 400, "Invalid article ID.");
        }

        const article = await getArticleById(Number(rawId));

        if (!article) {
            return renderDatabaseError(res, 404, "Article not found.");
        }

        return res.render("ejs/databaseArticle.ejs", {
            article,
        });
    } catch (error) {
        console.error("Failed to fetch article:", error.message);

        return renderDatabaseError(
            res,
            500,
            "Failed to fetch article from database.",
        );
    }
}

// JSON: ARTICLES LIST
export async function getDatabaseArticles(req, res) {
    try {
        const result = await getFilteredArticles(req.query ?? {});

        return res.status(200).json({
            success: true,
            source: "MongoDB Atlas",
            count: result.articles.length,
            ...result,
        });
    } catch (error) {
        if (error instanceof ApiError) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message,
            });
        }

        console.error("Failed to fetch articles:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch articles from database.",
        });
    }
}

// JSON: ARTICLE DETAILS
export async function getDatabaseArticleById(req, res) {
    try {
        const rawId = req.params.id;

        if (!isValidArticleId(rawId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid article ID.",
            });
        }

        const article = await getArticleById(Number(rawId), req.query?.fields);

        if (!article) {
            return res.status(404).json({
                success: false,
                message: "Article not found.",
            });
        }

        return res.status(200).json({
            success: true,
            source: "MongoDB Atlas",
            article,
        });
    } catch (error) {
        if (error instanceof ApiError) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message,
            });
        }

        console.error("Failed to fetch article:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch article from database.",
        });
    }
}
