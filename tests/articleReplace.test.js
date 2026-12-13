import { describe, it, afterEach, mock } from "node:test";

import assert from "node:assert/strict";

import Article from "../src/models/Article.js";

import { replaceArticle } from "../src/services/articleCrudService.js";

import { replaceDatabaseArticle } from "../src/controllers/articleCrudController.js";

const validArticle = {
    id: 4,
    title: "Advanced Database Architecture",
    description: "Learn modern database architecture.",
    content: "Modern databases support scalable applications.",
    author: "Michael Brown",
    category: "Database Architecture",
};

const existingArticle = {
    _id: "507f1f77bcf86cd799439011",
    createdAt: new Date("2026-01-01T10:00:00.000Z"),
};

const successfulResult = {
    acknowledged: true,
    matchedCount: 1,
    modifiedCount: 1,
};

function createFindQuery(result) {
    return {
        select() {
            return this;
        },

        lean() {
            return this;
        },

        async exec() {
            return result;
        },
    };
}

function createWriteQuery(result) {
    return {
        async exec() {
            return result;
        },
    };
}

function mockExistingArticle(article = existingArticle) {
    return mock.method(Article, "findOne", () => createFindQuery(article));
}

function mockSuccessfulReplacement() {
    return mock.method(Article, "replaceOne", () =>
        createWriteQuery(successfulResult),
    );
}

function createResponse() {
    return {
        statusCode: 200,
        body: null,

        status(code) {
            this.statusCode = code;
            return this;
        },

        json(body) {
            this.body = body;
            return this;
        },
    };
}

afterEach(() => {
    mock.restoreAll();
});

describe("Article Replace Service", () => {
    it("should replace an existing article", async () => {
        const findOne = mockExistingArticle();

        const replaceOne = mockSuccessfulReplacement();

        const result = await replaceArticle(4, validArticle);

        assert.deepEqual(result, successfulResult);

        assert.deepEqual(findOne.mock.calls[0].arguments, [{ id: 4 }]);

        assert.equal(replaceOne.mock.callCount(), 1);
    });

    it("should preserve the original creation date", async () => {
        mockExistingArticle();

        const replaceOne = mockSuccessfulReplacement();

        await replaceArticle(4, validArticle);

        const replacement = replaceOne.mock.calls[0].arguments[1];

        assert.deepEqual(replacement.createdAt, existingArticle.createdAt);
    });

    it("should preserve the article ID", async () => {
        mockExistingArticle();

        const replaceOne = mockSuccessfulReplacement();

        await replaceArticle(4, validArticle);

        const replacement = replaceOne.mock.calls[0].arguments[1];

        assert.equal(replacement.id, 4);
    });

    it("should target the original MongoDB document", async () => {
        mockExistingArticle();

        const replaceOne = mockSuccessfulReplacement();

        await replaceArticle(4, validArticle);

        const filter = replaceOne.mock.calls[0].arguments[0];

        assert.deepEqual(filter, {
            _id: existingArticle._id,
            id: 4,
        });
    });

    it("should generate a new update timestamp", async () => {
        mockExistingArticle();

        const replaceOne = mockSuccessfulReplacement();

        const startedAt = Date.now();

        await replaceArticle(4, validArticle);

        const replacement = replaceOne.mock.calls[0].arguments[1];

        assert.ok(replacement.updatedAt instanceof Date);

        assert.ok(replacement.updatedAt.getTime() >= startedAt);

        assert.ok(replacement.updatedAt.getTime() <= Date.now());
    });

    it("should use safe replacement options", async () => {
        mockExistingArticle();

        const replaceOne = mockSuccessfulReplacement();

        await replaceArticle(4, validArticle);

        const options = replaceOne.mock.calls[0].arguments[2];

        assert.deepEqual(options, {
            runValidators: true,
            upsert: false,
            timestamps: false,
        });
    });

    it("should replace all article fields", async () => {
        mockExistingArticle();

        const replaceOne = mockSuccessfulReplacement();

        await replaceArticle(4, validArticle);

        const replacement = replaceOne.mock.calls[0].arguments[1];

        for (const field of Object.keys(validArticle)) {
            assert.equal(replacement[field], validArticle[field]);
        }

        assert.equal(Object.hasOwn(replacement, "$set"), false);
    });

    it("should accept an ID from route parameters", async () => {
        mockExistingArticle();

        const replaceOne = mockSuccessfulReplacement();

        const data = { ...validArticle };

        delete data.id;

        await replaceArticle("4", data);

        const replacement = replaceOne.mock.calls[0].arguments[1];

        assert.equal(replacement.id, 4);
    });

    it("should trim replacement fields", async () => {
        mockExistingArticle();

        const replaceOne = mockSuccessfulReplacement();

        await replaceArticle(4, {
            ...validArticle,
            title: "  Advanced Database Architecture  ",
        });

        const replacement = replaceOne.mock.calls[0].arguments[1];

        assert.equal(replacement.title, validArticle.title);
    });

    it("should reject invalid article IDs", async () => {
        await assert.rejects(
            replaceArticle("abc", validArticle),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject incomplete replacements", async () => {
        await assert.rejects(
            replaceArticle(4, {
                title: "New article",
            }),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject article ID changes", async () => {
        await assert.rejects(
            replaceArticle(4, {
                ...validArticle,
                id: 100,
            }),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject timestamp manipulation", async () => {
        await assert.rejects(
            replaceArticle(4, {
                ...validArticle,
                createdAt: new Date(),
            }),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject MongoDB ObjectId changes", async () => {
        await assert.rejects(
            replaceArticle(4, {
                ...validArticle,
                _id: "507f1f77bcf86cd799439012",
            }),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject MongoDB operators", async () => {
        await assert.rejects(
            replaceArticle(4, {
                ...validArticle,
                $set: {
                    title: "Injected title",
                },
            }),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject invalid data before database access", async () => {
        const findOne = mockExistingArticle();

        const replaceOne = mockSuccessfulReplacement();

        await assert.rejects(
            replaceArticle(4, {}),
            (error) => error.statusCode === 400,
        );

        assert.equal(findOne.mock.callCount(), 0);

        assert.equal(replaceOne.mock.callCount(), 0);
    });

    it("should return 404 for a missing article", async () => {
        mockExistingArticle(null);

        const replaceOne = mockSuccessfulReplacement();

        await assert.rejects(
            replaceArticle(4, validArticle),
            (error) => error.statusCode === 404,
        );

        assert.equal(replaceOne.mock.callCount(), 0);
    });

    it("should handle an article deleted before replacement", async () => {
        mockExistingArticle();

        mock.method(Article, "replaceOne", () =>
            createWriteQuery({
                acknowledged: true,
                matchedCount: 0,
                modifiedCount: 0,
            }),
        );

        await assert.rejects(
            replaceArticle(4, validArticle),
            (error) => error.statusCode === 404,
        );
    });

    it("should accept matched but unchanged documents", async () => {
        mockExistingArticle();

        mock.method(Article, "replaceOne", () =>
            createWriteQuery({
                acknowledged: true,
                matchedCount: 1,
                modifiedCount: 0,
            }),
        );

        const result = await replaceArticle(4, validArticle);

        assert.equal(result.matchedCount, 1);
        assert.equal(result.modifiedCount, 0);
    });

    it("should propagate read errors", async () => {
        mock.method(Article, "findOne", () => ({
            select() {
                return this;
            },

            lean() {
                return this;
            },

            async exec() {
                throw new Error("Database unavailable");
            },
        }));

        await assert.rejects(
            replaceArticle(4, validArticle),
            /Database unavailable/,
        );
    });

    it("should propagate replacement errors", async () => {
        mockExistingArticle();

        mock.method(Article, "replaceOne", () => ({
            async exec() {
                throw new Error("Replacement failed");
            },
        }));

        await assert.rejects(
            replaceArticle(4, validArticle),
            /Replacement failed/,
        );
    });
});

describe("Article Replace Controller", () => {
    it("should return 200 for successful replacement", async () => {
        mockExistingArticle();

        mockSuccessfulReplacement();

        const res = createResponse();
        const next = mock.fn();

        await replaceDatabaseArticle(
            {
                params: {
                    id: "4",
                },
                body: validArticle,
            },
            res,
            next,
        );

        assert.equal(res.statusCode, 200);
        assert.equal(res.body.success, true);
        assert.equal(res.body.matchedCount, 1);
        assert.equal(res.body.modifiedCount, 1);

        assert.equal(res.body.message, "Article replacement completed.");

        assert.equal(next.mock.callCount(), 0);
    });

    it("should forward validation errors", async () => {
        const res = createResponse();
        const next = mock.fn();

        await replaceDatabaseArticle(
            {
                params: {
                    id: "4",
                },
                body: {},
            },
            res,
            next,
        );

        assert.equal(next.mock.callCount(), 1);

        assert.equal(next.mock.calls[0].arguments[0].statusCode, 400);
    });

    it("should forward not found errors", async () => {
        mockExistingArticle(null);

        const res = createResponse();
        const next = mock.fn();

        await replaceDatabaseArticle(
            {
                params: {
                    id: "4",
                },
                body: validArticle,
            },
            res,
            next,
        );

        assert.equal(next.mock.callCount(), 1);

        assert.equal(next.mock.calls[0].arguments[0].statusCode, 404);
    });

    it("should forward database errors", async () => {
        mockExistingArticle();

        mock.method(Article, "replaceOne", () => ({
            async exec() {
                throw new Error("Database unavailable");
            },
        }));

        const res = createResponse();
        const next = mock.fn();

        await replaceDatabaseArticle(
            {
                params: {
                    id: "4",
                },
                body: validArticle,
            },
            res,
            next,
        );

        assert.equal(next.mock.callCount(), 1);

        assert.equal(
            next.mock.calls[0].arguments[0].message,
            "Database unavailable",
        );
    });
});
