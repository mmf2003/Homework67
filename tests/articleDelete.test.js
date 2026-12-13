import { describe, it, afterEach, mock } from "node:test";

import assert from "node:assert/strict";

import Article from "../src/models/Article.js";

import {
    deleteArticle,
    deleteManyArticles,
} from "../src/services/articleCrudService.js";

import {
    deleteDatabaseArticle,
    deleteDatabaseArticles,
} from "../src/controllers/articleCrudController.js";

import { validateDeleteManyArticles } from "../src/utils/articleValidation.js";

function createQuery(result) {
    return {
        async exec() {
            return result;
        },
    };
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

describe("Article Delete Service", () => {
    it("should delete a single article", async () => {
        const deleteOne = mock.method(Article, "deleteOne", () =>
            createQuery({
                acknowledged: true,
                deletedCount: 1,
            }),
        );

        const result = await deleteArticle(5);

        assert.deepEqual(result, {
            acknowledged: true,
            deletedCount: 1,
        });

        assert.equal(deleteOne.mock.callCount(), 1);

        assert.deepEqual(deleteOne.mock.calls[0].arguments, [{ id: 5 }]);
    });

    it("should normalize string article IDs", async () => {
        const deleteOne = mock.method(Article, "deleteOne", () =>
            createQuery({
                acknowledged: true,
                deletedCount: 1,
            }),
        );

        await deleteArticle("5");

        assert.deepEqual(deleteOne.mock.calls[0].arguments, [{ id: 5 }]);
    });

    it("should reject invalid article IDs", async () => {
        await assert.rejects(
            deleteArticle("abc"),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject negative article IDs", async () => {
        await assert.rejects(
            deleteArticle(-1),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject zero article IDs", async () => {
        await assert.rejects(
            deleteArticle(0),
            (error) => error.statusCode === 400,
        );
    });

    it("should not access database for invalid IDs", async () => {
        const deleteOne = mock.method(Article, "deleteOne", () => {
            throw new Error("Unexpected database call");
        });

        await assert.rejects(
            deleteArticle("invalid"),
            (error) => error.statusCode === 400,
        );

        assert.equal(deleteOne.mock.callCount(), 0);
    });

    it("should return 404 for missing articles", async () => {
        mock.method(Article, "deleteOne", () =>
            createQuery({
                acknowledged: true,
                deletedCount: 0,
            }),
        );

        await assert.rejects(
            deleteArticle(999),
            (error) => error.statusCode === 404,
        );
    });

    it("should propagate database errors", async () => {
        mock.method(Article, "deleteOne", () => ({
            async exec() {
                throw new Error("Database unavailable");
            },
        }));

        await assert.rejects(deleteArticle(5), /Database unavailable/);
    });
});

describe("Article Bulk Delete Service", () => {
    it("should delete multiple articles", async () => {
        const deleteMany = mock.method(Article, "deleteMany", () =>
            createQuery({
                acknowledged: true,
                deletedCount: 2,
            }),
        );

        const result = await deleteManyArticles({
            ids: [6, 7],
        });

        assert.deepEqual(result, {
            acknowledged: true,
            requestedCount: 2,
            deletedCount: 2,
            unmatchedCount: 0,
        });

        assert.deepEqual(deleteMany.mock.calls[0].arguments, [
            {
                id: {
                    $in: [6, 7],
                },
            },
        ]);
    });

    it("should remove duplicate article IDs", async () => {
        const deleteMany = mock.method(Article, "deleteMany", () =>
            createQuery({
                acknowledged: true,
                deletedCount: 2,
            }),
        );

        const result = await deleteManyArticles({
            ids: [6, 6, "6", 7],
        });

        assert.equal(result.requestedCount, 2);

        assert.deepEqual(deleteMany.mock.calls[0].arguments[0], {
            id: {
                $in: [6, 7],
            },
        });
    });

    it("should report partially matched IDs", async () => {
        mock.method(Article, "deleteMany", () =>
            createQuery({
                acknowledged: true,
                deletedCount: 2,
            }),
        );

        const result = await deleteManyArticles({
            ids: [6, 7, 999],
        });

        assert.equal(result.requestedCount, 3);
        assert.equal(result.deletedCount, 2);
        assert.equal(result.unmatchedCount, 1);
    });

    it("should return 404 when no articles match", async () => {
        mock.method(Article, "deleteMany", () =>
            createQuery({
                acknowledged: true,
                deletedCount: 0,
            }),
        );

        await assert.rejects(
            deleteManyArticles({
                ids: [998, 999],
            }),
            (error) => error.statusCode === 404,
        );
    });

    it("should reject empty ID arrays", async () => {
        const deleteMany = mock.method(Article, "deleteMany", () => {
            throw new Error("Unexpected database call");
        });

        await assert.rejects(
            deleteManyArticles({
                ids: [],
            }),
            (error) => error.statusCode === 400,
        );

        assert.equal(deleteMany.mock.callCount(), 0);
    });

    it("should reject arbitrary database filters", async () => {
        await assert.rejects(
            deleteManyArticles({
                filter: {},
            }),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject invalid IDs in bulk requests", async () => {
        await assert.rejects(
            deleteManyArticles({
                ids: [6, -1],
            }),
            (error) => error.statusCode === 400,
        );
    });

    it("should propagate bulk deletion errors", async () => {
        mock.method(Article, "deleteMany", () => ({
            async exec() {
                throw new Error("Database unavailable");
            },
        }));

        await assert.rejects(
            deleteManyArticles({
                ids: [6, 7],
            }),
            /Database unavailable/,
        );
    });
});

describe("Article Delete Validation", () => {
    it("should reject missing request bodies", () => {
        assert.throws(
            () => validateDeleteManyArticles(undefined),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject array request bodies", () => {
        assert.throws(
            () => validateDeleteManyArticles([6, 7]),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject missing IDs", () => {
        assert.throws(
            () => validateDeleteManyArticles({}),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject non-array IDs", () => {
        assert.throws(
            () =>
                validateDeleteManyArticles({
                    ids: "6,7",
                }),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject MongoDB operators", () => {
        assert.throws(
            () =>
                validateDeleteManyArticles({
                    ids: {
                        $gt: 0,
                    },
                }),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject unknown fields", () => {
        assert.throws(
            () =>
                validateDeleteManyArticles({
                    ids: [6, 7],
                    deleteAll: true,
                }),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject more than 100 IDs", () => {
        const ids = Array.from({ length: 101 }, (_, index) => index + 1);

        assert.throws(
            () =>
                validateDeleteManyArticles({
                    ids,
                }),
            (error) => error.statusCode === 400,
        );
    });

    it("should accept exactly 100 IDs", () => {
        const ids = Array.from({ length: 100 }, (_, index) => index + 1);

        const result = validateDeleteManyArticles({
            ids,
        });

        assert.equal(result.ids.length, 100);
    });

    it("should normalize and deduplicate IDs", () => {
        const result = validateDeleteManyArticles({
            ids: [6, "6", 7, "7"],
        });

        assert.deepEqual(result, {
            ids: [6, 7],
        });
    });
});

describe("Article Delete Controller", () => {
    it("should return 200 for successful deletion", async () => {
        mock.method(Article, "deleteOne", () =>
            createQuery({
                acknowledged: true,
                deletedCount: 1,
            }),
        );

        const res = createResponse();
        const next = mock.fn();

        await deleteDatabaseArticle(
            {
                params: {
                    id: "5",
                },
            },
            res,
            next,
        );

        assert.equal(res.statusCode, 200);
        assert.equal(res.body.success, true);
        assert.equal(res.body.deletedCount, 1);
        assert.equal(next.mock.callCount(), 0);
    });

    it("should forward invalid ID errors", async () => {
        const res = createResponse();
        const next = mock.fn();

        await deleteDatabaseArticle(
            {
                params: {
                    id: "abc",
                },
            },
            res,
            next,
        );

        assert.equal(next.mock.callCount(), 1);

        assert.equal(next.mock.calls[0].arguments[0].statusCode, 400);
    });

    it("should forward missing article errors", async () => {
        mock.method(Article, "deleteOne", () =>
            createQuery({
                acknowledged: true,
                deletedCount: 0,
            }),
        );

        const res = createResponse();
        const next = mock.fn();

        await deleteDatabaseArticle(
            {
                params: {
                    id: "999",
                },
            },
            res,
            next,
        );

        assert.equal(next.mock.callCount(), 1);

        assert.equal(next.mock.calls[0].arguments[0].statusCode, 404);
    });

    it("should return 200 for bulk deletion", async () => {
        mock.method(Article, "deleteMany", () =>
            createQuery({
                acknowledged: true,
                deletedCount: 2,
            }),
        );

        const res = createResponse();
        const next = mock.fn();

        await deleteDatabaseArticles(
            {
                body: {
                    ids: [6, 7],
                },
            },
            res,
            next,
        );

        assert.equal(res.statusCode, 200);
        assert.equal(res.body.success, true);
        assert.equal(res.body.deletedCount, 2);
        assert.equal(res.body.unmatchedCount, 0);
        assert.equal(next.mock.callCount(), 0);
    });

    it("should forward bulk validation errors", async () => {
        const res = createResponse();
        const next = mock.fn();

        await deleteDatabaseArticles(
            {
                body: {
                    ids: [],
                },
            },
            res,
            next,
        );

        assert.equal(next.mock.callCount(), 1);

        assert.equal(next.mock.calls[0].arguments[0].statusCode, 400);
    });

    it("should forward bulk database errors", async () => {
        mock.method(Article, "deleteMany", () => ({
            async exec() {
                throw new Error("Database unavailable");
            },
        }));

        const res = createResponse();
        const next = mock.fn();

        await deleteDatabaseArticles(
            {
                body: {
                    ids: [6, 7],
                },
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
