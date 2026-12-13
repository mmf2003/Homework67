import { describe, it, afterEach, mock } from "node:test";

import assert from "node:assert/strict";

import { EventEmitter } from "node:events";

import express from "express";
import request from "supertest";

import Article from "../src/models/Article.js";

import databaseRoutes from "../src/routes/databaseRoutes.js";

import { waitForDrain, writeChunk } from "../src/utils/streamResponse.js";

afterEach(() => {
    mock.restoreAll();
});

const articles = [
    {
        id: 1,
        title: "Node.js Fundamentals",
    },
    {
        id: 2,
        title: "Express.js Fundamentals",
    },
    {
        id: 3,
        title: "MongoDB Fundamentals",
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

function parseNDJSON(response) {
    const text = response.text.trim();

    if (!text) {
        return [];
    }

    return text.split("\n").map((line) => JSON.parse(line));
}

// NDJSON ROUTES

describe("MongoDB Cursor Streaming Routes", () => {
    it("should return NDJSON response", async () => {
        mockCursor();

        const response = await request(createTestApp()).get(
            "/database/api/cursor/articles",
        );

        assert.equal(response.status, 200);

        assert.match(response.headers["content-type"], /application\/x-ndjson/);
    });

    it("should stream individual JSON documents", async () => {
        mockCursor();

        const response = await request(createTestApp()).get(
            "/database/api/cursor/articles",
        );

        assert.deepEqual(parseNDJSON(response), articles);
    });

    it("should close cursor after streaming", async () => {
        const { cursor } = mockCursor();

        await request(createTestApp()).get("/database/api/cursor/articles");

        assert.equal(cursor.close.mock.callCount(), 1);
    });

    it("should support custom batch size", async () => {
        const { query } = mockCursor();

        const response = await request(createTestApp()).get(
            "/database/api/cursor/articles?batchSize=50",
        );

        assert.equal(response.status, 200);

        assert.deepEqual(query.batchSize.mock.calls[0].arguments, [50]);
    });

    it("should support custom document limit", async () => {
        const { query } = mockCursor(articles.slice(0, 2));

        const response = await request(createTestApp()).get(
            "/database/api/cursor/articles?limit=2",
        );

        assert.equal(response.status, 200);

        assert.deepEqual(query.limit.mock.calls[0].arguments, [2]);

        assert.equal(parseNDJSON(response).length, 2);
    });

    it("should support field projection", async () => {
        const { query } = mockCursor();

        const response = await request(createTestApp()).get(
            "/database/api/cursor/articles?fields=id,title",
        );

        assert.equal(response.status, 200);

        assert.deepEqual(query.select.mock.calls[0].arguments, [
            {
                id: 1,
                title: 1,
                _id: 0,
            },
        ]);
    });

    it("should support category filtering", async () => {
        mockCursor();

        const response = await request(createTestApp()).get(
            "/database/api/cursor/articles?category=Backend",
        );

        assert.equal(response.status, 200);

        assert.deepEqual(Article.find.mock.calls[0].arguments, [
            { category: "Backend" },
        ]);
    });

    it("should return empty stream for empty collection", async () => {
        mockCursor([]);

        const response = await request(createTestApp()).get(
            "/database/api/cursor/articles",
        );

        assert.equal(response.status, 200);

        assert.equal(response.text, "");
    });

    it("should reject invalid batch size", async () => {
        const response = await request(createTestApp()).get(
            "/database/api/cursor/articles?batchSize=0",
        );

        assert.equal(response.status, 400);

        assert.equal(response.body.success, false);
    });

    it("should reject excessive document limit", async () => {
        const response = await request(createTestApp()).get(
            "/database/api/cursor/articles?limit=100001",
        );

        assert.equal(response.status, 400);
    });

    it("should reject invalid projection", async () => {
        const response = await request(createTestApp()).get(
            "/database/api/cursor/articles?fields=password",
        );

        assert.equal(response.status, 400);
    });

    it("should handle database errors before streaming", async () => {
        const { cursor } = mockCursor([], new Error("Database error"));

        const response = await request(createTestApp()).get(
            "/database/api/cursor/articles",
        );

        assert.equal(response.status, 500);

        assert.equal(response.body.success, false);

        assert.equal(cursor.close.mock.callCount(), 1);
    });
});

// CURSOR COUNT ROUTES

describe("MongoDB Cursor Count Routes", () => {
    it("should count processed documents", async () => {
        mockCursor();

        const response = await request(createTestApp()).get(
            "/database/api/cursor/count",
        );

        assert.equal(response.status, 200);

        assert.deepEqual(response.body, {
            success: true,
            source: "MongoDB Atlas",
            method: "cursor",
            count: 3,
            batchSize: 100,
            limit: 1000,
        });
    });

    it("should return zero for empty collection", async () => {
        mockCursor([]);

        const response = await request(createTestApp()).get(
            "/database/api/cursor/count",
        );

        assert.equal(response.status, 200);

        assert.equal(response.body.count, 0);
    });

    it("should support custom cursor options", async () => {
        mockCursor(articles.slice(0, 2));

        const response = await request(createTestApp()).get(
            "/database/api/cursor/count?batchSize=20&limit=2",
        );

        assert.equal(response.status, 200);

        assert.equal(response.body.count, 2);

        assert.equal(response.body.batchSize, 20);

        assert.equal(response.body.limit, 2);
    });

    it("should reject invalid cursor options", async () => {
        const response = await request(createTestApp()).get(
            "/database/api/cursor/count?limit=-1",
        );

        assert.equal(response.status, 400);
    });

    it("should handle cursor errors", async () => {
        mockCursor([], new Error("Database error"));

        const response = await request(createTestApp()).get(
            "/database/api/cursor/count",
        );

        assert.equal(response.status, 500);
    });
});

// STREAM RESPONSE HELPERS

function createMockResponse(writeResult = true) {
    const res = new EventEmitter();

    res.destroyed = false;

    res.writableEnded = false;

    res.write = mock.fn(() => writeResult);

    return res;
}

describe("Stream Response Helpers", () => {
    it("should write chunk immediately", async () => {
        const res = createMockResponse(true);

        const result = await writeChunk(res, "test\n");

        assert.equal(result, true);

        assert.deepEqual(res.write.mock.calls[0].arguments, ["test\n"]);
    });

    it("should wait for drain when buffer is full", async () => {
        const res = createMockResponse(false);

        const pending = writeChunk(res, "test\n");

        res.emit("drain");

        assert.equal(await pending, true);
    });

    it("should stop waiting when client disconnects", async () => {
        const res = createMockResponse(false);

        const pending = writeChunk(res, "test\n");

        res.emit("close");

        assert.equal(await pending, false);
    });

    it("should not write to destroyed response", async () => {
        const res = createMockResponse();

        res.destroyed = true;

        const result = await writeChunk(res, "test\n");

        assert.equal(result, false);

        assert.equal(res.write.mock.callCount(), 0);
    });

    it("should not write to ended response", async () => {
        const res = createMockResponse();

        res.writableEnded = true;

        assert.equal(await writeChunk(res, "test\n"), false);
    });

    it("should reject response errors", async () => {
        const res = createMockResponse(false);

        const pending = writeChunk(res, "test\n");

        res.emit("error", new Error("Stream error"));

        await assert.rejects(pending, /Stream error/);
    });

    it("should remove listeners after drain", async () => {
        const res = createMockResponse();

        const pending = waitForDrain(res);

        res.emit("drain");

        await pending;

        assert.equal(res.listenerCount("drain"), 0);

        assert.equal(res.listenerCount("close"), 0);

        assert.equal(res.listenerCount("error"), 0);
    });

    it("should stop waiting for destroyed response", async () => {
        const res = createMockResponse();

        res.destroyed = true;

        assert.equal(await waitForDrain(res), false);
    });
});
