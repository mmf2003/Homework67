import { describe, it, afterEach, mock } from "node:test";

import assert from "node:assert/strict";

import Article from "../src/models/Article.js";

import {
    parseCursorQuery,
    CURSOR_DEFAULTS,
} from "../src/utils/articleCursorQuery.js";

import {
    createArticleCursor,
    streamArticles,
    processArticles,
    countArticlesWithCursor,
} from "../src/services/articleCursorService.js";

afterEach(() => {
    mock.restoreAll();
});

const articles = [
    {
        id: 1,
        title: "Node.js Fundamentals",
        category: "Backend",
    },
    {
        id: 2,
        title: "Express.js Fundamentals",
        category: "Frameworks",
    },
    {
        id: 3,
        title: "MongoDB Fundamentals",
        category: "Database",
    },
];

// MOCK MONGODB CURSOR
function mockArticleCursor(documents = articles, cursorError = null) {
    const cursor = {
        close: mock.fn(async () => {}),

        async *[Symbol.asyncIterator]() {
            for (const document of documents) {
                yield document;
            }

            if (cursorError) {
                throw cursorError;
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

// CURSOR QUERY VALIDATION
describe("Article Cursor Query", () => {
    it("should use default cursor options", () => {
        const result = parseCursorQuery();

        assert.equal(result.batchSize, CURSOR_DEFAULTS.batchSize);

        assert.equal(result.limit, CURSOR_DEFAULTS.limit);

        assert.deepEqual(result.filter, {});

        assert.deepEqual(result.sortOptions, { id: 1 });

        assert.equal(result.projection, null);
    });

    it("should parse custom batch size", () => {
        const result = parseCursorQuery({
            batchSize: "250",
        });

        assert.equal(result.batchSize, 250);
    });

    it("should parse custom limit", () => {
        const result = parseCursorQuery({
            limit: "5000",
        });

        assert.equal(result.limit, 5000);
    });

    it("should reject zero batch size", () => {
        assert.throws(
            () =>
                parseCursorQuery({
                    batchSize: "0",
                }),
            /positive integer/,
        );
    });

    it("should reject negative batch size", () => {
        assert.throws(
            () =>
                parseCursorQuery({
                    batchSize: "-10",
                }),
            /positive integer/,
        );
    });

    it("should reject decimal batch size", () => {
        assert.throws(
            () =>
                parseCursorQuery({
                    batchSize: "1.5",
                }),
            /positive integer/,
        );
    });

    it("should reject non-numeric batch size", () => {
        assert.throws(
            () =>
                parseCursorQuery({
                    batchSize: "invalid",
                }),
            /positive integer/,
        );
    });

    it("should reject excessive batch size", () => {
        assert.throws(
            () =>
                parseCursorQuery({
                    batchSize: "1001",
                }),
            /cannot exceed/,
        );
    });

    it("should reject excessive limit", () => {
        assert.throws(
            () =>
                parseCursorQuery({
                    limit: "100001",
                }),
            /cannot exceed/,
        );
    });

    it("should reject zero limit", () => {
        assert.throws(
            () =>
                parseCursorQuery({
                    limit: "0",
                }),
            /positive integer/,
        );
    });

    it("should reject array parameters", () => {
        assert.throws(
            () =>
                parseCursorQuery({
                    batchSize: ["10", "20"],
                }),
            /positive integer/,
        );
    });

    it("should support category filtering", () => {
        const result = parseCursorQuery({
            category: "Backend",
        });

        assert.deepEqual(result.filter, { category: "Backend" });
    });

    it("should support author filtering", () => {
        const result = parseCursorQuery({
            author: "Alex Johnson",
        });

        assert.deepEqual(result.filter, { author: "Alex Johnson" });
    });

    it("should support sorting", () => {
        const result = parseCursorQuery({
            sort: "id_desc",
        });

        assert.deepEqual(result.sortOptions, { id: -1 });
    });

    it("should support field projection", () => {
        const result = parseCursorQuery({
            fields: "id,title",
        });

        assert.deepEqual(result.projection, {
            id: 1,
            title: 1,
            _id: 0,
        });
    });

    it("should reject invalid projection fields", () => {
        assert.throws(
            () =>
                parseCursorQuery({
                    fields: "password",
                }),
            /Invalid projection fields/,
        );
    });
});

// CURSOR CREATION
describe("Article Cursor Creation", () => {
    it("should create a MongoDB cursor", () => {
        const { cursor, query } = mockArticleCursor();

        const result = createArticleCursor();

        assert.equal(result, cursor);

        assert.equal(query.cursor.mock.callCount(), 1);

        assert.equal(query.lean.mock.callCount(), 1);
    });

    it("should apply batch size and limit", () => {
        const { query } = mockArticleCursor();

        createArticleCursor({
            batchSize: "50",
            limit: "500",
        });

        assert.deepEqual(query.batchSize.mock.calls[0].arguments, [50]);

        assert.deepEqual(query.limit.mock.calls[0].arguments, [500]);
    });

    it("should apply filters", () => {
        mockArticleCursor();

        createArticleCursor({
            category: "Backend",
        });

        assert.deepEqual(Article.find.mock.calls[0].arguments, [
            { category: "Backend" },
        ]);
    });

    it("should apply sorting", () => {
        const { query } = mockArticleCursor();

        createArticleCursor({
            sort: "id_desc",
        });

        assert.deepEqual(query.sort.mock.calls[0].arguments, [{ id: -1 }]);
    });

    it("should apply projection", () => {
        const { query } = mockArticleCursor();

        createArticleCursor({
            fields: "id,title",
        });

        assert.deepEqual(query.select.mock.calls[0].arguments, [
            {
                id: 1,
                title: 1,
                _id: 0,
            },
        ]);
    });
});

// STREAMING
describe("Article Cursor Streaming", () => {
    it("should stream articles individually", async () => {
        const { cursor } = mockArticleCursor();

        let count = 0;

        for await (const article of streamArticles()) {
            assert.equal(article.id, count + 1);

            count++;
        }

        assert.equal(count, 3);

        assert.equal(cursor.close.mock.callCount(), 1);
    });

    it("should handle an empty collection", async () => {
        const { cursor } = mockArticleCursor([]);

        let count = 0;

        for await (const article of streamArticles()) {
            count++;
        }

        assert.equal(count, 0);

        assert.equal(cursor.close.mock.callCount(), 1);
    });

    it("should close cursor after early termination", async () => {
        const { cursor } = mockArticleCursor();

        for await (const article of streamArticles()) {
            assert.equal(article.id, 1);

            break;
        }

        assert.equal(cursor.close.mock.callCount(), 1);
    });

    it("should close cursor after iteration error", async () => {
        const { cursor } = mockArticleCursor([], new Error("Database error"));

        await assert.rejects(async () => {
            for await (const article of streamArticles()) {
                // Consume documents.
            }
        }, /Database error/);

        assert.equal(cursor.close.mock.callCount(), 1);
    });
});

// CURSOR PROCESSING
describe("Article Cursor Processing", () => {
    it("should process all articles", async () => {
        mockArticleCursor();

        const handler = mock.fn(async () => {});

        const result = await processArticles({}, handler);

        assert.equal(result.processedCount, 3);

        assert.equal(handler.mock.callCount(), 3);
    });

    it("should reject invalid callback", async () => {
        await assert.rejects(
            () => processArticles({}, null),
            /onArticle must be a function/,
        );
    });

    it("should close cursor if callback fails", async () => {
        const { cursor } = mockArticleCursor();

        await assert.rejects(
            () =>
                processArticles({}, async () => {
                    throw new Error("Processing failed");
                }),
            /Processing failed/,
        );

        assert.equal(cursor.close.mock.callCount(), 1);
    });

    it("should count documents using cursor", async () => {
        const { query } = mockArticleCursor();

        const result = await countArticlesWithCursor();

        assert.deepEqual(result, { count: 3 });

        assert.deepEqual(query.select.mock.calls[0].arguments, [
            {
                id: 1,
                _id: 0,
            },
        ]);
    });

    it("should return zero for empty collection", async () => {
        mockArticleCursor([]);

        const result = await countArticlesWithCursor();

        assert.deepEqual(result, { count: 0 });
    });
});
