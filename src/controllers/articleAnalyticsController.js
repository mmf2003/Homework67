import {
    getAnalyticsSummary,
    getCategoryAnalytics,
    getAuthorAnalytics,
    getContentAnalytics,
    getDashboardAnalytics,
} from "../services/articleAnalyticsService.js";

import { parseAnalyticsQuery } from "../utils/articleAnalyticsQuery.js";

// COMMON ANALYTICS RESPONSE

function sendAnalyticsResponse(res, type, data, options) {
    res.setHeader("Cache-Control", "no-store");

    return res.status(200).json({
        success: true,

        source: "MongoDB Atlas",

        method: "aggregation",

        type,

        filters: {
            search: options.search,
            category: options.category,
            author: options.author,
        },

        limit: options.limit,

        data,
    });
}

// GET SUMMARY ANALYTICS

export async function getDatabaseAnalyticsSummary(req, res, next) {
    try {
        const query = req.query ?? {};

        const options = parseAnalyticsQuery(query);

        const data = await getAnalyticsSummary(query);

        return sendAnalyticsResponse(res, "summary", data, options);
    } catch (error) {
        return next(error);
    }
}

// GET CATEGORY ANALYTICS

export async function getDatabaseCategoryAnalytics(req, res, next) {
    try {
        const query = req.query ?? {};

        const options = parseAnalyticsQuery(query);

        const data = await getCategoryAnalytics(query);

        return sendAnalyticsResponse(res, "categories", data, options);
    } catch (error) {
        return next(error);
    }
}

// GET AUTHOR ANALYTICS

export async function getDatabaseAuthorAnalytics(req, res, next) {
    try {
        const query = req.query ?? {};

        const options = parseAnalyticsQuery(query);

        const data = await getAuthorAnalytics(query);

        return sendAnalyticsResponse(res, "authors", data, options);
    } catch (error) {
        return next(error);
    }
}

// GET CONTENT ANALYTICS

export async function getDatabaseContentAnalytics(req, res, next) {
    try {
        const query = req.query ?? {};

        const options = parseAnalyticsQuery(query);

        const data = await getContentAnalytics(query);

        return sendAnalyticsResponse(res, "content", data, options);
    } catch (error) {
        return next(error);
    }
}

// GET COMBINED DASHBOARD ANALYTICS

export async function getDatabaseDashboardAnalytics(req, res, next) {
    try {
        const query = req.query ?? {};

        const options = parseAnalyticsQuery(query);

        const data = await getDashboardAnalytics(query);

        return sendAnalyticsResponse(res, "dashboard", data, options);
    } catch (error) {
        return next(error);
    }
}
