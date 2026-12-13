import { describe, it, afterEach, mock } from "node:test";

import assert from "node:assert/strict";

import Article from "../src/models/Article.js";

import {
    createArticle,
    createManyArticles,
} from "../src/services/articleCrudService.js";

import {
    createDatabaseArticle,
    createDatabaseArticles,
} from "../src/controllers/articleCrudController.js";

import {
    requireDatabaseAuth,
    requireDatabaseAdmin,
    requireDatabaseJson,
} from "../src/middleware/databaseAuth.js";

import { databaseErrorHandler } from "../src/middleware/databaseErrorHandler.js";

import { ApiError } from "../src/utils/ApiError.js";

const validArticle = {
    id: 4,
    title: "Introduction to MongoDB",
    description: "Learn MongoDB fundamentals.",
    content: "MongoDB is a document-oriented database.",
    author: "David Smith",
    category: "Database",
};

function createDocument(data) {
    return {
        toObject() {
            return {
                ...data,
                _id: "mock-object-id",
            };
        },
    };
}

function createResponse() {
    return {
        statusCode: 200,
        body: null,
        locationPath: null,
        headersSent: false,

        status(code) {
            this.statusCode = code;
            return this;
        },

        json(body) {
            this.body = body;
            return this;
        },

        location(path) {
            this.locationPath = path;
            return this;
        },
    };
}

afterEach(() => {
    mock.restoreAll();
});

describe("Article Create Service", () => {
    it("should create a single article", async () => {
        const insertOne = mock.method(Article, "insertOne", async (data) =>
            createDocument(data),
        );

        const result = await createArticle(validArticle);

        assert.equal(result.id, 4);
        assert.equal(result.title, validArticle.title);

        assert.equal(insertOne.mock.callCount(), 1);

        assert.deepEqual(insertOne.mock.calls[0].arguments, [validArticle]);
    });

    it("should normalize article fields", async () => {
        mock.method(Article, "insertOne", async (data) => createDocument(data));

        const result = await createArticle({
            ...validArticle,
            title: "  Introduction to MongoDB  ",
        });

        assert.equal(result.title, "Introduction to MongoDB");
    });

    it("should reject invalid article data", async () => {
        const insertOne = mock.method(Article, "insertOne", async () => {
            throw new Error("Unexpected database call");
        });

        await assert.rejects(
            createArticle({ id: 4 }),
            (error) => error.statusCode === 400,
        );

        assert.equal(insertOne.mock.callCount(), 0);
    });

    it("should propagate duplicate ID errors", async () => {
        const duplicateError = new Error("Duplicate key");

        duplicateError.code = 11000;

        mock.method(Article, "insertOne", async () => {
            throw duplicateError;
        });

        await assert.rejects(
            createArticle(validArticle),
            (error) => error.code === 11000,
        );
    });

    it("should create multiple articles", async () => {
        const articles = [
            validArticle,
            {
                ...validArticle,
                id: 5,
            },
        ];

        const insertMany = mock.method(Article, "insertMany", async (data) =>
            data.map(createDocument),
        );

        const result = await createManyArticles({
            articles,
        });

        assert.equal(result.length, 2);
        assert.equal(result[0].id, 4);
        assert.equal(result[1].id, 5);

        assert.deepEqual(insertMany.mock.calls[0].arguments, [
            articles,
            { ordered: true },
        ]);
    });

    it("should reject an empty bulk request", async () => {
        await assert.rejects(
            createManyArticles({
                articles: [],
            }),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject duplicate IDs in bulk requests", async () => {
        await assert.rejects(
            createManyArticles({
                articles: [validArticle, validArticle],
            }),
            (error) => error.statusCode === 400,
        );
    });

    it("should propagate bulk insertion errors", async () => {
        mock.method(Article, "insertMany", async () => {
            throw new Error("Database unavailable");
        });

        await assert.rejects(
            createManyArticles({
                articles: [validArticle],
            }),
            /Database unavailable/,
        );
    });
});

describe("Article Create Controller", () => {
    it("should return 201 for a created article", async () => {
        mock.method(Article, "insertOne", async (data) => createDocument(data));

        const res = createResponse();
        const next = mock.fn();

        await createDatabaseArticle({ body: validArticle }, res, next);

        assert.equal(res.statusCode, 201);
        assert.equal(res.body.success, true);
        assert.equal(res.body.article.id, 4);

        assert.equal(res.locationPath, "/database/api/articles/4");

        assert.equal(next.mock.callCount(), 0);
    });

    it("should forward validation errors", async () => {
        const res = createResponse();
        const next = mock.fn();

        await createDatabaseArticle({ body: {} }, res, next);

        assert.equal(next.mock.callCount(), 1);

        const error = next.mock.calls[0].arguments[0];

        assert.equal(error.statusCode, 400);
    });

    it("should return 201 for multiple articles", async () => {
        mock.method(Article, "insertMany", async (data) =>
            data.map(createDocument),
        );

        const res = createResponse();
        const next = mock.fn();

        await createDatabaseArticles(
            {
                body: {
                    articles: [
                        validArticle,
                        {
                            ...validArticle,
                            id: 5,
                        },
                    ],
                },
            },
            res,
            next,
        );

        assert.equal(res.statusCode, 201);
        assert.equal(res.body.success, true);
        assert.equal(res.body.insertedCount, 2);
        assert.equal(res.body.articles.length, 2);
        assert.equal(next.mock.callCount(), 0);
    });

    it("should forward bulk creation errors", async () => {
        const res = createResponse();
        const next = mock.fn();

        await createDatabaseArticles(
            {
                body: {
                    articles: [],
                },
            },
            res,
            next,
        );

        assert.equal(next.mock.callCount(), 1);

        assert.equal(next.mock.calls[0].arguments[0].statusCode, 400);
    });
});

describe("Database Authorization", () => {
    it("should allow authenticated users", () => {
        const next = mock.fn();

        requireDatabaseAuth(
            {
                isAuthenticated: () => true,
                user: { role: "admin" },
            },
            {},
            next,
        );

        assert.equal(next.mock.callCount(), 1);

        assert.deepEqual(next.mock.calls[0].arguments, []);
    });

    it("should reject unauthenticated users", () => {
        const next = mock.fn();

        requireDatabaseAuth(
            {
                isAuthenticated: () => false,
            },
            {},
            next,
        );

        assert.equal(next.mock.calls[0].arguments[0].statusCode, 401);
    });

    it("should reject missing Passport middleware", () => {
        const next = mock.fn();

        requireDatabaseAuth({}, {}, next);

        assert.equal(next.mock.calls[0].arguments[0].statusCode, 401);
    });

    it("should allow administrators", () => {
        const next = mock.fn();

        requireDatabaseAdmin(
            {
                user: { role: "admin" },
            },
            {},
            next,
        );

        assert.deepEqual(next.mock.calls[0].arguments, []);
    });

    it("should reject regular users", () => {
        const next = mock.fn();

        requireDatabaseAdmin(
            {
                user: { role: "user" },
            },
            {},
            next,
        );

        assert.equal(next.mock.calls[0].arguments[0].statusCode, 403);
    });

    it("should reject missing user", () => {
        const next = mock.fn();

        requireDatabaseAdmin({}, {}, next);

        assert.equal(next.mock.calls[0].arguments[0].statusCode, 403);
    });

    it("should accept JSON requests", () => {
        const next = mock.fn();

        requireDatabaseJson(
            {
                is: () => "application/json",
            },
            {},
            next,
        );

        assert.deepEqual(next.mock.calls[0].arguments, []);
    });

    it("should reject unsupported content types", () => {
        const next = mock.fn();

        requireDatabaseJson(
            {
                is: () => false,
            },
            {},
            next,
        );

        assert.equal(next.mock.calls[0].arguments[0].statusCode, 415);
    });
});

describe("Database Create Error Handling", () => {
    it("should return 400 for validation errors", () => {
        const res = createResponse();

        databaseErrorHandler(
            ApiError.badRequest("Invalid article."),
            {},
            res,
            mock.fn(),
        );

        assert.equal(res.statusCode, 400);
        assert.equal(res.body.success, false);
    });

    it("should return 409 for duplicate IDs", () => {
        const res = createResponse();

        const error = new Error("Duplicate key");
        error.code = 11000;

        databaseErrorHandler(error, {}, res, mock.fn());

        assert.equal(res.statusCode, 409);

        assert.equal(res.body.message, "Article ID already exists.");
    });

    it("should return 403 for forbidden operations", () => {
        const res = createResponse();

        databaseErrorHandler(ApiError.forbidden(), {}, res, mock.fn());

        assert.equal(res.statusCode, 403);
    });

    it("should return 500 for unexpected errors", () => {
        const res = createResponse();

        databaseErrorHandler(new Error("Unexpected error"), {}, res, mock.fn());

        assert.equal(res.statusCode, 500);

        assert.equal(res.body.message, "Internal server error.");
    });
});
