import { describe, it, afterEach, mock } from "node:test";

import assert from "node:assert/strict";

import Article from "../src/models/Article.js";

import {
    parseAnalyticsQuery,
    ANALYTICS_DEFAULTS,
} from "../src/utils/articleAnalyticsQuery.js";

import {
    EMPTY_SUMMARY,
    EMPTY_CONTENT_STATS,
    buildSummaryPipeline,
    buildCategoriesPipeline,
    buildAuthorsPipeline,
    buildContentPipeline,
    buildDashboardPipeline,
} from "../src/utils/articleAggregation.js";

import {
    getAnalyticsSummary,
    getCategoryAnalytics,
    getAuthorAnalytics,
    getContentAnalytics,
    getDashboardAnalytics,
} from "../src/services/articleAnalyticsService.js";

afterEach(() => {
    mock.restoreAll();
});

// TEST DATA

const summary = {
    totalArticles: 3,
    uniqueAuthors: 3,
    uniqueCategories: 3,
    totalContentLength: 1500,
    averageContentLength: 500,
    minContentLength: 300,
    maxContentLength: 700,
    averageArticlesPerAuthor: 1,
};

const categories = [
    {
        category: "Backend",
        articleCount: 1,
        uniqueAuthors: 1,
        totalContentLength: 500,
        averageContentLength: 500,
    },
];

const authors = [
    {
        author: "Alex Johnson",
        articleCount: 1,
        uniqueCategories: 1,
        totalContentLength: 500,
        averageContentLength: 500,
    },
];

const content = {
    totalArticles: 3,
    totalContentLength: 1500,
    averageContentLength: 500,
    minContentLength: 300,
    maxContentLength: 700,
    averageTitleLength: 25,
    averageDescriptionLength: 80,
};

// MOCK AGGREGATION

function mockAggregation(documents = [], error = null) {
    const aggregation = {};

    aggregation.option = mock.fn(() => aggregation);

    aggregation.allowDiskUse = mock.fn(() => aggregation);

    aggregation.exec = mock.fn(async () => {
        if (error) {
            throw error;
        }

        return documents;
    });

    mock.method(Article, "aggregate", () => aggregation);

    return aggregation;
}

// QUERY VALIDATION

describe("Analytics Query Validation", () => {
    it("should use default options", () => {
        const result = parseAnalyticsQuery();

        assert.equal(result.limit, ANALYTICS_DEFAULTS.limit);

        assert.deepEqual(result.filter, {});
    });

    it("should parse custom limit", () => {
        const result = parseAnalyticsQuery({
            limit: "25",
        });

        assert.equal(result.limit, 25);
    });

    it("should reject zero limit", () => {
        assert.throws(
            () =>
                parseAnalyticsQuery({
                    limit: "0",
                }),
            /positive integer/,
        );
    });

    it("should reject negative limit", () => {
        assert.throws(
            () =>
                parseAnalyticsQuery({
                    limit: "-1",
                }),
            /positive integer/,
        );
    });

    it("should reject decimal limit", () => {
        assert.throws(
            () =>
                parseAnalyticsQuery({
                    limit: "1.5",
                }),
            /positive integer/,
        );
    });

    it("should reject non-numeric limit", () => {
        assert.throws(
            () =>
                parseAnalyticsQuery({
                    limit: "invalid",
                }),
            /positive integer/,
        );
    });

    it("should reject excessive limit", () => {
        assert.throws(
            () =>
                parseAnalyticsQuery({
                    limit: "101",
                }),
            /cannot exceed/,
        );
    });

    it("should reject array parameters", () => {
        assert.throws(
            () =>
                parseAnalyticsQuery({
                    limit: ["10", "20"],
                }),
            /positive integer/,
        );
    });

    it("should support category filtering", () => {
        const result = parseAnalyticsQuery({
            category: "Backend",
        });

        assert.deepEqual(result.filter, { category: "Backend" });
    });

    it("should support author filtering", () => {
        const result = parseAnalyticsQuery({
            author: "Alex Johnson",
        });

        assert.deepEqual(result.filter, { author: "Alex Johnson" });
    });

    it("should support search filtering", () => {
        const result = parseAnalyticsQuery({
            search: "MongoDB",
        });

        assert.ok(Array.isArray(result.filter.$or));
    });
});

// AGGREGATION PIPELINES

describe("Article Aggregation Pipelines", () => {
    it("should build summary pipeline", () => {
        const pipeline = buildSummaryPipeline();

        assert.equal(pipeline.length, 4);

        assert.deepEqual(pipeline[0], { $match: {} });

        assert.ok(pipeline[2].$group);

        assert.deepEqual(pipeline[2].$group.totalArticles, { $sum: 1 });
    });

    it("should apply summary filter", () => {
        const pipeline = buildSummaryPipeline({
            category: "Backend",
        });

        assert.deepEqual(pipeline[0], {
            $match: {
                category: "Backend",
            },
        });
    });

    it("should calculate unique authors", () => {
        const pipeline = buildSummaryPipeline();

        assert.deepEqual(pipeline[2].$group.authors, { $addToSet: "$author" });
    });

    it("should calculate unique categories", () => {
        const pipeline = buildSummaryPipeline();

        assert.deepEqual(pipeline[2].$group.categories, {
            $addToSet: "$category",
        });
    });

    it("should calculate average content length", () => {
        const pipeline = buildSummaryPipeline();

        assert.deepEqual(pipeline[2].$group.averageContentLength, {
            $avg: "$contentLength",
        });
    });

    it("should build category pipeline", () => {
        const pipeline = buildCategoriesPipeline();

        assert.equal(pipeline[2].$group._id, "$category");

        assert.deepEqual(pipeline.at(-1), { $limit: 10 });
    });

    it("should apply custom category limit", () => {
        const pipeline = buildCategoriesPipeline({}, 5);

        assert.deepEqual(pipeline.at(-1), { $limit: 5 });
    });

    it("should build author pipeline", () => {
        const pipeline = buildAuthorsPipeline();

        assert.equal(pipeline[2].$group._id, "$author");
    });

    it("should sort authors by article count", () => {
        const pipeline = buildAuthorsPipeline();

        assert.deepEqual(pipeline[4], {
            $sort: {
                articleCount: -1,
                author: 1,
            },
        });
    });

    it("should build content pipeline", () => {
        const pipeline = buildContentPipeline();

        assert.ok(pipeline[1].$project.contentLength.$strLenCP);

        assert.ok(pipeline[2].$group.averageTitleLength);
    });

    it("should build combined facet pipeline", () => {
        const pipeline = buildDashboardPipeline();

        assert.equal(pipeline.length, 2);

        assert.deepEqual(Object.keys(pipeline[1].$facet), [
            "summary",
            "categories",
            "authors",
            "content",
        ]);
    });

    it("should apply dashboard filters and limits", () => {
        const pipeline = buildDashboardPipeline({ category: "Backend" }, 5);

        assert.deepEqual(pipeline[0], {
            $match: {
                category: "Backend",
            },
        });

        assert.deepEqual(pipeline[1].$facet.categories.at(-1), { $limit: 5 });

        assert.deepEqual(pipeline[1].$facet.authors.at(-1), { $limit: 5 });
    });
});

// ANALYTICS SERVICE

describe("Article Analytics Service", () => {
    it("should return analytics summary", async () => {
        mockAggregation([summary]);

        const result = await getAnalyticsSummary();

        assert.deepEqual(result, summary);
    });

    it("should return empty summary", async () => {
        mockAggregation([]);

        const result = await getAnalyticsSummary();

        assert.deepEqual(result, EMPTY_SUMMARY);
    });

    it("should return category analytics", async () => {
        mockAggregation(categories);

        const result = await getCategoryAnalytics();

        assert.deepEqual(result, categories);
    });

    it("should return empty categories", async () => {
        mockAggregation([]);

        const result = await getCategoryAnalytics();

        assert.deepEqual(result, []);
    });

    it("should return author analytics", async () => {
        mockAggregation(authors);

        const result = await getAuthorAnalytics();

        assert.deepEqual(result, authors);
    });

    it("should return empty authors", async () => {
        mockAggregation([]);

        const result = await getAuthorAnalytics();

        assert.deepEqual(result, []);
    });

    it("should return content analytics", async () => {
        mockAggregation([content]);

        const result = await getContentAnalytics();

        assert.deepEqual(result, content);
    });

    it("should return empty content analytics", async () => {
        mockAggregation([]);

        const result = await getContentAnalytics();

        assert.deepEqual(result, EMPTY_CONTENT_STATS);
    });

    it("should return combined dashboard analytics", async () => {
        mockAggregation([
            {
                summary: [summary],
                categories,
                authors,
                content: [content],
            },
        ]);

        const result = await getDashboardAnalytics();

        assert.deepEqual(result, {
            summary,
            categories,
            authors,
            content,
        });
    });

    it("should handle empty facet results", async () => {
        mockAggregation([
            {
                summary: [],
                categories: [],
                authors: [],
                content: [],
            },
        ]);

        const result = await getDashboardAnalytics();

        assert.deepEqual(result, {
            summary: EMPTY_SUMMARY,
            categories: [],
            authors: [],
            content: EMPTY_CONTENT_STATS,
        });
    });

    it("should handle missing dashboard result", async () => {
        mockAggregation([]);

        const result = await getDashboardAnalytics();

        assert.deepEqual(result, {
            summary: EMPTY_SUMMARY,
            categories: [],
            authors: [],
            content: EMPTY_CONTENT_STATS,
        });
    });

    it("should apply filters to aggregation", async () => {
        mockAggregation([summary]);

        await getAnalyticsSummary({
            category: "Backend",
        });

        const pipeline = Article.aggregate.mock.calls[0].arguments[0];

        assert.deepEqual(pipeline[0], {
            $match: {
                category: "Backend",
            },
        });
    });

    it("should apply custom analytics limit", async () => {
        mockAggregation(categories);

        await getCategoryAnalytics({
            limit: "5",
        });

        const pipeline = Article.aggregate.mock.calls[0].arguments[0];

        assert.deepEqual(pipeline.at(-1), { $limit: 5 });
    });

    it("should configure aggregation timeout", async () => {
        const aggregation = mockAggregation([summary]);

        await getAnalyticsSummary();

        assert.deepEqual(aggregation.option.mock.calls[0].arguments, [
            { maxTimeMS: 15000 },
        ]);
    });

    it("should allow disk usage", async () => {
        const aggregation = mockAggregation([summary]);

        await getAnalyticsSummary();

        assert.deepEqual(aggregation.allowDiskUse.mock.calls[0].arguments, [
            true,
        ]);
    });

    it("should execute aggregation only once for dashboard", async () => {
        mockAggregation([]);

        await getDashboardAnalytics();

        assert.equal(Article.aggregate.mock.callCount(), 1);
    });

    it("should reject invalid analytics parameters", async () => {
        await assert.rejects(
            () =>
                getCategoryAnalytics({
                    limit: "0",
                }),
            /positive integer/,
        );
    });

    it("should propagate database errors", async () => {
        mockAggregation([], new Error("Aggregation failed"));

        await assert.rejects(() => getAnalyticsSummary(), /Aggregation failed/);
    });
});
