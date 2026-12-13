import { describe, it, afterEach, mock } from "node:test";

import assert from "node:assert/strict";

import express from "express";
import request from "supertest";

import Article from "../src/models/Article.js";

import databaseRoutes from "../src/routes/databaseRoutes.js";

import {
    DEFAULT_EXPORT_FIELDS,
    getExportFields,
    escapeCsvValue,
    createCsvHeader,
    createCsvRow,
    createExportFilename,
} from "../src/utils/articleExport.js";

afterEach(() => {
    mock.restoreAll();
});

const articles = [
    {
        id: 1,
        title: "Node.js Fundamentals",
        author: "Alex Johnson",
        category: "Backend",
    },
    {
        id: 2,
        title: "Express.js Fundamentals",
        author: "Emma Wilson",
        category: "Frameworks",
    },
    {
        id: 3,
        title: "MongoDB Fundamentals",
        author: "Michael Brown",
        category: "Database",
    },
];

function createTestApp() {
    const app = express();

    app.use(express.json());

    app.use("/database", databaseRoutes);

    return app;
}

function mockCursor(documents = articles, error = null) {
    const cursor = {
        close: mock.fn(async () => {}),

        async *[Symbol.asyncIterator]() {
            for (const document of documents) {
                yield document;
            }

            if (error) {
                throw error;
            }
        },
    };

    const query = {};

    query.sort = mock.fn(() => query);
    query.limit = mock.fn(() => query);
    query.batchSize = mock.fn(() => query);
    query.lean = mock.fn(() => query);
    query.select = mock.fn(() => query);
    query.cursor = mock.fn(() => cursor);

    mock.method(Article, "find", () => query);

    return {
        cursor,
        query,
    };
}

// EXPORT FIELD VALIDATION

describe("Article Export Fields", () => {
    it("should return default export fields", () => {
        assert.deepEqual(getExportFields(), [...DEFAULT_EXPORT_FIELDS]);
    });

    it("should support custom fields", () => {
        assert.deepEqual(getExportFields("id,title"), ["id", "title"]);
    });

    it("should support MongoDB ObjectId", () => {
        assert.deepEqual(getExportFields("_id,id,title"), [
            "_id",
            "id",
            "title",
        ]);
    });

    it("should remove duplicate fields", () => {
        assert.deepEqual(getExportFields("id,title,id"), ["id", "title"]);
    });

    it("should reject invalid fields", () => {
        assert.throws(
            () => getExportFields("password"),
            /Invalid projection fields/,
        );
    });

    it("should reject empty fields", () => {
        assert.throws(
            () => getExportFields(""),
            /At least one projection field/,
        );
    });
});

// CSV SERIALIZATION

describe("CSV Serialization", () => {
    it("should serialize regular strings", () => {
        assert.equal(escapeCsvValue("MongoDB"), "MongoDB");
    });

    it("should serialize numbers", () => {
        assert.equal(escapeCsvValue(123), "123");
    });

    it("should serialize boolean values", () => {
        assert.equal(escapeCsvValue(true), "true");
    });

    it("should serialize null values", () => {
        assert.equal(escapeCsvValue(null), "");
    });

    it("should serialize undefined values", () => {
        assert.equal(escapeCsvValue(undefined), "");
    });

    it("should escape commas", () => {
        assert.equal(escapeCsvValue("Node.js, Express"), '"Node.js, Express"');
    });

    it("should escape double quotes", () => {
        assert.equal(escapeCsvValue('Learn "MongoDB"'), '"Learn ""MongoDB"""');
    });

    it("should escape line breaks", () => {
        assert.equal(escapeCsvValue("Line 1\nLine 2"), '"Line 1\nLine 2"');
    });

    it("should serialize dates", () => {
        const date = new Date("2026-01-01T00:00:00.000Z");

        assert.equal(escapeCsvValue(date), "2026-01-01T00:00:00.000Z");
    });

    it("should serialize objects", () => {
        assert.equal(escapeCsvValue({ id: 1 }), '"{""id"":1}"');
    });

    it("should protect against formula injection", () => {
        assert.equal(escapeCsvValue("=1+1"), "'=1+1");
    });

    it("should protect formulas with leading spaces", () => {
        assert.equal(escapeCsvValue("  =1+1"), "'  =1+1");
    });

    it("should protect formulas starting with plus", () => {
        assert.equal(escapeCsvValue("+1+1"), "'+1+1");
    });

    it("should preserve negative numeric values", () => {
        assert.equal(escapeCsvValue(-100), "-100");
    });

    it("should create CSV header", () => {
        assert.equal(createCsvHeader(["id", "title"]), "id,title\r\n");
    });

    it("should create CSV row", () => {
        assert.equal(
            createCsvRow(articles[0], ["id", "title"]),
            "1,Node.js Fundamentals\r\n",
        );
    });

    it("should handle missing fields", () => {
        assert.equal(createCsvRow({ id: 1 }, ["id", "title"]), "1,\r\n");
    });

    it("should generate CSV filename", () => {
        assert.match(
            createExportFilename("csv"),
            /^articles-\d{4}-\d{2}-\d{2}\.csv$/,
        );
    });

    it("should generate JSON filename", () => {
        assert.match(
            createExportFilename("json"),
            /^articles-\d{4}-\d{2}-\d{2}\.json$/,
        );
    });
});

// CSV EXPORT ROUTES

describe("CSV Export Routes", () => {
    it("should return CSV content type", async () => {
        mockCursor();

        const response = await request(createTestApp()).get(
            "/database/api/cursor/export/csv",
        );

        assert.equal(response.status, 200);

        assert.match(response.headers["content-type"], /text\/csv/);
    });

    it("should return attachment header", async () => {
        mockCursor();

        const response = await request(createTestApp()).get(
            "/database/api/cursor/export/csv",
        );

        assert.match(
            response.headers["content-disposition"],
            /attachment; filename="articles-.*\.csv"/,
        );
    });

    it("should export selected fields", async () => {
        const { query } = mockCursor();

        const response = await request(createTestApp()).get(
            "/database/api/cursor/export/csv?fields=id,title",
        );

        assert.equal(response.status, 200);

        assert.equal(
            response.text.replace(/^\uFEFF/, ""),
            "id,title\r\n" +
                "1,Node.js Fundamentals\r\n" +
                "2,Express.js Fundamentals\r\n" +
                "3,MongoDB Fundamentals\r\n",
        );

        assert.deepEqual(query.select.mock.calls[0].arguments, [
            { id: 1, title: 1, _id: 0 },
        ]);
    });

    it("should export header for empty collection", async () => {
        mockCursor([]);

        const response = await request(createTestApp()).get(
            "/database/api/cursor/export/csv?fields=id,title",
        );

        assert.equal(response.status, 200);

        assert.equal(response.text.replace(/^\uFEFF/, ""), "id,title\r\n");
    });

    it("should close cursor after CSV export", async () => {
        const { cursor } = mockCursor();

        await request(createTestApp()).get("/database/api/cursor/export/csv");

        assert.equal(cursor.close.mock.callCount(), 1);
    });

    it("should reject invalid CSV projection", async () => {
        const response = await request(createTestApp()).get(
            "/database/api/cursor/export/csv?fields=password",
        );

        assert.equal(response.status, 400);
    });

    it("should handle database errors before CSV streaming", async () => {
        const { cursor } = mockCursor([], new Error("Database error"));

        const response = await request(createTestApp()).get(
            "/database/api/cursor/export/csv",
        );

        assert.equal(response.status, 500);

        assert.equal(response.body.success, false);

        assert.equal(cursor.close.mock.callCount(), 1);
    });
});

// JSON EXPORT ROUTES

describe("JSON Export Routes", () => {
    it("should return JSON content type", async () => {
        mockCursor();

        const response = await request(createTestApp()).get(
            "/database/api/cursor/export/json",
        );

        assert.equal(response.status, 200);

        assert.match(response.headers["content-type"], /application\/json/);
    });

    it("should return attachment header", async () => {
        mockCursor();

        const response = await request(createTestApp()).get(
            "/database/api/cursor/export/json",
        );

        assert.match(
            response.headers["content-disposition"],
            /attachment; filename="articles-.*\.json"/,
        );
    });

    it("should export valid JSON array", async () => {
        mockCursor();

        const response = await request(createTestApp()).get(
            "/database/api/cursor/export/json",
        );

        assert.deepEqual(response.body, articles);
    });

    it("should export empty JSON array", async () => {
        mockCursor([]);

        const response = await request(createTestApp()).get(
            "/database/api/cursor/export/json",
        );

        assert.deepEqual(response.body, []);
    });

    it("should support field projection", async () => {
        const { query } = mockCursor([
            {
                id: 1,
                title: "Node.js Fundamentals",
            },
        ]);

        const response = await request(createTestApp()).get(
            "/database/api/cursor/export/json?fields=id,title",
        );

        assert.deepEqual(response.body, [
            {
                id: 1,
                title: "Node.js Fundamentals",
            },
        ]);

        assert.deepEqual(query.select.mock.calls[0].arguments, [
            { id: 1, title: 1, _id: 0 },
        ]);
    });

    it("should support custom batch size", async () => {
        const { query } = mockCursor();

        await request(createTestApp()).get(
            "/database/api/cursor/export/json?batchSize=50",
        );

        assert.deepEqual(query.batchSize.mock.calls[0].arguments, [50]);
    });

    it("should support document limit", async () => {
        const { query } = mockCursor(articles.slice(0, 2));

        const response = await request(createTestApp()).get(
            "/database/api/cursor/export/json?limit=2",
        );

        assert.equal(response.body.length, 2);

        assert.deepEqual(query.limit.mock.calls[0].arguments, [2]);
    });

    it("should support category filtering", async () => {
        mockCursor([articles[0]]);

        const response = await request(createTestApp()).get(
            "/database/api/cursor/export/json?category=Backend",
        );

        assert.equal(response.body.length, 1);

        assert.deepEqual(Article.find.mock.calls[0].arguments, [
            { category: "Backend" },
        ]);
    });

    it("should close cursor after JSON export", async () => {
        const { cursor } = mockCursor();

        await request(createTestApp()).get("/database/api/cursor/export/json");

        assert.equal(cursor.close.mock.callCount(), 1);
    });

    it("should reject invalid batch size", async () => {
        const response = await request(createTestApp()).get(
            "/database/api/cursor/export/json?batchSize=0",
        );

        assert.equal(response.status, 400);
    });

    it("should handle database errors before JSON streaming", async () => {
        const { cursor } = mockCursor([], new Error("Database error"));

        const response = await request(createTestApp()).get(
            "/database/api/cursor/export/json",
        );

        assert.equal(response.status, 500);

        assert.equal(response.body.success, false);

        assert.equal(cursor.close.mock.callCount(), 1);
    });
});
