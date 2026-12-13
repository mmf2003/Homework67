import { describe, it, afterEach, mock } from "node:test";

import assert from "node:assert/strict";

import express from "express";
import request from "supertest";

import Article from "../src/models/Article.js";

import databaseRoutes from "../src/routes/databaseRoutes.js";

import {
    EMPTY_SUMMARY,
    EMPTY_CONTENT_STATS,
} from "../src/utils/articleAggregation.js";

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

const dashboard = {
    summary,
    categories,
    authors,
    content,
};

// CREATE TEST APPLICATION

function createTestApp() {
    const app = express();

    app.use(express.json());

    app.use("/database", databaseRoutes);

    return app;
}

// MOCK MONGODB AGGREGATION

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

// PARAMETERIZED ENDPOINTS

const endpoints = [
    {
        type: "summary",
        documents: [summary],
        expected: summary,
        empty: EMPTY_SUMMARY,
    },
    {
        type: "categories",
        documents: categories,
        expected: categories,
        empty: [],
    },
    {
        type: "authors",
        documents: authors,
        expected: authors,
        empty: [],
    },
    {
        type: "content",
        documents: [content],
        expected: content,
        empty: EMPTY_CONTENT_STATS,
    },
    {
        type: "dashboard",
        documents: [
            {
                summary: [summary],
                categories,
                authors,
                content: [content],
            },
        ],
        expected: dashboard,
        empty: {
            summary: EMPTY_SUMMARY,
            categories: [],
            authors: [],
            content: EMPTY_CONTENT_STATS,
        },
    },
];

// ANALYTICS ROUTE TESTS

describe("MongoDB Analytics API", () => {
    for (const endpoint of endpoints) {
        const url = `/database/api/analytics/${endpoint.type}`;

        it(`should return ${endpoint.type} analytics`, async () => {
            mockAggregation(endpoint.documents);

            const response = await request(createTestApp()).get(url);

            assert.equal(response.status, 200);

            assert.equal(response.body.success, true);

            assert.equal(response.body.source, "MongoDB Atlas");

            assert.equal(response.body.method, "aggregation");

            assert.equal(response.body.type, endpoint.type);

            assert.deepEqual(response.body.data, endpoint.expected);
        });

        it(`should return empty ${endpoint.type} analytics`, async () => {
            mockAggregation([]);

            const response = await request(createTestApp()).get(url);

            assert.equal(response.status, 200);

            assert.deepEqual(response.body.data, endpoint.empty);
        });

        it(`should support filters for ${endpoint.type}`, async () => {
            mockAggregation(endpoint.documents);

            const response = await request(createTestApp()).get(
                `${url}?category=Backend&author=Alex%20Johnson`,
            );

            assert.equal(response.status, 200);

            assert.deepEqual(response.body.filters, {
                search: "",
                category: "Backend",
                author: "Alex Johnson",
            });

            const pipeline = Article.aggregate.mock.calls[0].arguments[0];

            assert.deepEqual(pipeline[0], {
                $match: {
                    category: "Backend",
                    author: "Alex Johnson",
                },
            });
        });

        it(`should reject invalid limit for ${endpoint.type}`, async () => {
            const response = await request(createTestApp()).get(
                `${url}?limit=0`,
            );

            assert.equal(response.status, 400);

            assert.equal(response.body.success, false);
        });

        it(`should reject excessive limit for ${endpoint.type}`, async () => {
            const response = await request(createTestApp()).get(
                `${url}?limit=101`,
            );

            assert.equal(response.status, 400);
        });

        it(`should handle database errors for ${endpoint.type}`, async () => {
            mockAggregation([], new Error("Aggregation failed"));

            const response = await request(createTestApp()).get(url);

            assert.equal(response.status, 500);

            assert.equal(response.body.success, false);
        });

        it(`should disable caching for ${endpoint.type}`, async () => {
            mockAggregation(endpoint.documents);

            const response = await request(createTestApp()).get(url);

            assert.equal(response.headers["cache-control"], "no-store");
        });
    }
});

// ADVANCED ANALYTICS TESTS

describe("Advanced Analytics API", () => {
    it("should support search filtering", async () => {
        mockAggregation([summary]);

        const response = await request(createTestApp()).get(
            "/database/api/analytics/summary?search=MongoDB",
        );

        assert.equal(response.status, 200);

        assert.equal(response.body.filters.search, "MongoDB");

        const pipeline = Article.aggregate.mock.calls[0].arguments[0];

        assert.ok(Array.isArray(pipeline[0].$match.$or));
    });

    it("should support custom category limit", async () => {
        mockAggregation(categories);

        const response = await request(createTestApp()).get(
            "/database/api/analytics/categories?limit=5",
        );

        assert.equal(response.status, 200);

        assert.equal(response.body.limit, 5);

        const pipeline = Article.aggregate.mock.calls[0].arguments[0];

        assert.deepEqual(pipeline.at(-1), { $limit: 5 });
    });

    it("should support custom author limit", async () => {
        mockAggregation(authors);

        const response = await request(createTestApp()).get(
            "/database/api/analytics/authors?limit=3",
        );

        assert.equal(response.status, 200);

        assert.equal(response.body.limit, 3);

        const pipeline = Article.aggregate.mock.calls[0].arguments[0];

        assert.deepEqual(pipeline.at(-1), { $limit: 3 });
    });

    it("should use default analytics limit", async () => {
        mockAggregation(categories);

        const response = await request(createTestApp()).get(
            "/database/api/analytics/categories",
        );

        assert.equal(response.body.limit, 10);
    });

    it("should execute only one aggregation for dashboard", async () => {
        mockAggregation([
            {
                summary: [summary],
                categories,
                authors,
                content: [content],
            },
        ]);

        const response = await request(createTestApp()).get(
            "/database/api/analytics/dashboard",
        );

        assert.equal(response.status, 200);

        assert.equal(Article.aggregate.mock.callCount(), 1);
    });

    it("should use facet for dashboard analytics", async () => {
        mockAggregation([]);

        await request(createTestApp()).get("/database/api/analytics/dashboard");

        const pipeline = Article.aggregate.mock.calls[0].arguments[0];

        assert.ok(pipeline[1].$facet);

        assert.deepEqual(Object.keys(pipeline[1].$facet), [
            "summary",
            "categories",
            "authors",
            "content",
        ]);
    });

    it("should reject duplicated limit parameters", async () => {
        const response = await request(createTestApp()).get(
            "/database/api/analytics/summary?limit=5&limit=10",
        );

        assert.equal(response.status, 400);
    });

    it("should validate before executing aggregation", async () => {
        mockAggregation([]);

        const response = await request(createTestApp()).get(
            "/database/api/analytics/dashboard?limit=-1",
        );

        assert.equal(response.status, 400);

        assert.equal(Article.aggregate.mock.callCount(), 0);
    });

    it("should return JSON content type", async () => {
        mockAggregation([summary]);

        const response = await request(createTestApp()).get(
            "/database/api/analytics/summary",
        );

        assert.match(response.headers["content-type"], /application\/json/);
    });
});
