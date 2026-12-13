import Article from "../models/Article.js";

import { parseAnalyticsQuery } from "../utils/articleAnalyticsQuery.js";

import {
    EMPTY_SUMMARY,
    EMPTY_CONTENT_STATS,
    buildSummaryPipeline,
    buildCategoriesPipeline,
    buildAuthorsPipeline,
    buildContentPipeline,
    buildDashboardPipeline,
} from "../utils/articleAggregation.js";

// EXECUTE AGGREGATION

async function executeAggregation(pipeline) {
    return Article.aggregate(pipeline)
        .option({
            maxTimeMS: 15000,
        })
        .allowDiskUse(true)
        .exec();
}

// GENERAL SUMMARY

export async function getAnalyticsSummary(query = {}) {
    const options = parseAnalyticsQuery(query);

    const pipeline = buildSummaryPipeline(options.filter);

    const [summary] = await executeAggregation(pipeline);

    return summary ?? { ...EMPTY_SUMMARY };
}

// CATEGORY STATISTICS

export async function getCategoryAnalytics(query = {}) {
    const options = parseAnalyticsQuery(query);

    const pipeline = buildCategoriesPipeline(options.filter, options.limit);

    return executeAggregation(pipeline);
}

// AUTHOR STATISTICS

export async function getAuthorAnalytics(query = {}) {
    const options = parseAnalyticsQuery(query);

    const pipeline = buildAuthorsPipeline(options.filter, options.limit);

    return executeAggregation(pipeline);
}

// CONTENT STATISTICS

export async function getContentAnalytics(query = {}) {
    const options = parseAnalyticsQuery(query);

    const pipeline = buildContentPipeline(options.filter);

    const [content] = await executeAggregation(pipeline);

    return content ?? { ...EMPTY_CONTENT_STATS };
}

// COMBINED DASHBOARD ANALYTICS

export async function getDashboardAnalytics(query = {}) {
    const options = parseAnalyticsQuery(query);

    const pipeline = buildDashboardPipeline(options.filter, options.limit);

    const [result] = await executeAggregation(pipeline);

    return {
        summary: result?.summary?.[0] ?? { ...EMPTY_SUMMARY },

        categories: result?.categories ?? [],

        authors: result?.authors ?? [],

        content: result?.content?.[0] ?? { ...EMPTY_CONTENT_STATS },
    };
}
