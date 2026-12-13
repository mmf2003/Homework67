import { describe, it, afterEach, mock } from "node:test";

import assert from "node:assert/strict";

import Article from "../src/models/Article.js";

import {
    updateArticle,
    updateManyArticles,
} from "../src/services/articleCrudService.js";

import {
    updateDatabaseArticle,
    updateDatabaseArticles,
} from "../src/controllers/articleCrudController.js";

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

describe("Article Update Service", () => {
    it("should update a single article", async () => {
        const updateOne = mock.method(Article, "updateOne", () =>
            createQuery({
                acknowledged: true,
                matchedCount: 1,
                modifiedCount: 1,
            }),
        );

        const result = await updateArticle(4, {
            title: "Updated MongoDB Guide",
        });

        assert.deepEqual(result, {
            acknowledged: true,
            matchedCount: 1,
            modifiedCount: 1,
        });

        assert.equal(updateOne.mock.callCount(), 1);

        assert.deepEqual(updateOne.mock.calls[0].arguments, [
            { id: 4 },
            {
                $set: {
                    title: "Updated MongoDB Guide",
                },
            },
            {
                runValidators: true,
                upsert: false,
            },
        ]);
    });

    it("should normalize article ID", async () => {
        const updateOne = mock.method(Article, "updateOne", () =>
            createQuery({
                acknowledged: true,
                matchedCount: 1,
                modifiedCount: 1,
            }),
        );

        await updateArticle("4", {
            category: "MongoDB",
        });

        assert.deepEqual(updateOne.mock.calls[0].arguments[0], { id: 4 });
    });

    it("should trim updated fields", async () => {
        const updateOne = mock.method(Article, "updateOne", () =>
            createQuery({
                acknowledged: true,
                matchedCount: 1,
                modifiedCount: 1,
            }),
        );

        await updateArticle(4, {
            title: "  Updated MongoDB Guide  ",
        });

        assert.deepEqual(updateOne.mock.calls[0].arguments[1], {
            $set: {
                title: "Updated MongoDB Guide",
            },
        });
    });

    it("should reject invalid article IDs", async () => {
        await assert.rejects(
            updateArticle("abc", {
                category: "MongoDB",
            }),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject empty updates", async () => {
        await assert.rejects(
            updateArticle(4, {}),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject article ID changes", async () => {
        await assert.rejects(
            updateArticle(4, {
                id: 100,
            }),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject timestamp changes", async () => {
        await assert.rejects(
            updateArticle(4, {
                createdAt: new Date(),
            }),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject MongoDB operators", async () => {
        await assert.rejects(
            updateArticle(4, {
                $set: {
                    category: "MongoDB",
                },
            }),
            (error) => error.statusCode === 400,
        );
    });

    it("should not call database for invalid data", async () => {
        const updateOne = mock.method(Article, "updateOne", () => {
            throw new Error("Unexpected database call");
        });

        await assert.rejects(
            updateArticle(4, {
                title: "A",
            }),
            (error) => error.statusCode === 400,
        );

        assert.equal(updateOne.mock.callCount(), 0);
    });

    it("should return 404 for missing articles", async () => {
        mock.method(Article, "updateOne", () =>
            createQuery({
                acknowledged: true,
                matchedCount: 0,
                modifiedCount: 0,
            }),
        );

        await assert.rejects(
            updateArticle(999, {
                category: "MongoDB",
            }),
            (error) => error.statusCode === 404,
        );
    });

    it("should accept matched but unchanged articles", async () => {
        mock.method(Article, "updateOne", () =>
            createQuery({
                acknowledged: true,
                matchedCount: 1,
                modifiedCount: 0,
            }),
        );

        const result = await updateArticle(4, {
            category: "MongoDB",
        });

        assert.equal(result.matchedCount, 1);
        assert.equal(result.modifiedCount, 0);
    });

    it("should propagate database errors", async () => {
        mock.method(Article, "updateOne", () => ({
            async exec() {
                throw new Error("Database unavailable");
            },
        }));

        await assert.rejects(
            updateArticle(4, {
                category: "MongoDB",
            }),
            /Database unavailable/,
        );
    });
});

describe("Article Bulk Update Service", () => {
    it("should update multiple articles", async () => {
        const updateMany = mock.method(Article, "updateMany", () =>
            createQuery({
                acknowledged: true,
                matchedCount: 3,
                modifiedCount: 3,
            }),
        );

        const result = await updateManyArticles({
            ids: [5, 6, 7],
            updates: {
                category: "Web Development",
            },
        });

        assert.deepEqual(result, {
            acknowledged: true,
            requestedCount: 3,
            matchedCount: 3,
            modifiedCount: 3,
            unmatchedCount: 0,
        });

        assert.deepEqual(updateMany.mock.calls[0].arguments, [
            {
                id: {
                    $in: [5, 6, 7],
                },
            },
            {
                $set: {
                    category: "Web Development",
                },
            },
            {
                runValidators: true,
                upsert: false,
            },
        ]);
    });

    it("should remove duplicate IDs", async () => {
        const updateMany = mock.method(Article, "updateMany", () =>
            createQuery({
                acknowledged: true,
                matchedCount: 2,
                modifiedCount: 2,
            }),
        );

        const result = await updateManyArticles({
            ids: [5, 5, "5", 6],
            updates: {
                category: "MongoDB",
            },
        });

        assert.equal(result.requestedCount, 2);

        assert.deepEqual(updateMany.mock.calls[0].arguments[0], {
            id: {
                $in: [5, 6],
            },
        });
    });

    it("should report partially matched IDs", async () => {
        mock.method(Article, "updateMany", () =>
            createQuery({
                acknowledged: true,
                matchedCount: 2,
                modifiedCount: 2,
            }),
        );

        const result = await updateManyArticles({
            ids: [5, 6, 999],
            updates: {
                category: "MongoDB",
            },
        });

        assert.equal(result.requestedCount, 3);
        assert.equal(result.matchedCount, 2);
        assert.equal(result.unmatchedCount, 1);
    });

    it("should return 404 when no articles match", async () => {
        mock.method(Article, "updateMany", () =>
            createQuery({
                acknowledged: true,
                matchedCount: 0,
                modifiedCount: 0,
            }),
        );

        await assert.rejects(
            updateManyArticles({
                ids: [998, 999],
                updates: {
                    category: "MongoDB",
                },
            }),
            (error) => error.statusCode === 404,
        );
    });

    it("should reject empty ID lists", async () => {
        const updateMany = mock.method(Article, "updateMany", () => {
            throw new Error("Unexpected database call");
        });

        await assert.rejects(
            updateManyArticles({
                ids: [],
                updates: {
                    category: "MongoDB",
                },
            }),
            (error) => error.statusCode === 400,
        );

        assert.equal(updateMany.mock.callCount(), 0);
    });

    it("should reject empty update objects", async () => {
        await assert.rejects(
            updateManyArticles({
                ids: [5, 6],
                updates: {},
            }),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject arbitrary database filters", async () => {
        await assert.rejects(
            updateManyArticles({
                filter: {},
                updates: {
                    category: "MongoDB",
                },
            }),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject invalid IDs", async () => {
        await assert.rejects(
            updateManyArticles({
                ids: [5, -1],
                updates: {
                    category: "MongoDB",
                },
            }),
            (error) => error.statusCode === 400,
        );
    });

    it("should propagate bulk update errors", async () => {
        mock.method(Article, "updateMany", () => ({
            async exec() {
                throw new Error("Database unavailable");
            },
        }));

        await assert.rejects(
            updateManyArticles({
                ids: [5, 6],
                updates: {
                    category: "MongoDB",
                },
            }),
            /Database unavailable/,
        );
    });
});

describe("Article Update Controller", () => {
    it("should return 200 for a successful update", async () => {
        mock.method(Article, "updateOne", () =>
            createQuery({
                acknowledged: true,
                matchedCount: 1,
                modifiedCount: 1,
            }),
        );

        const res = createResponse();
        const next = mock.fn();

        await updateDatabaseArticle(
            {
                params: {
                    id: "4",
                },
                body: {
                    category: "MongoDB",
                },
            },
            res,
            next,
        );

        assert.equal(res.statusCode, 200);
        assert.equal(res.body.success, true);
        assert.equal(res.body.modifiedCount, 1);
        assert.equal(next.mock.callCount(), 0);
    });

    it("should forward update validation errors", async () => {
        const res = createResponse();
        const next = mock.fn();

        await updateDatabaseArticle(
            {
                params: {
                    id: "abc",
                },
                body: {
                    category: "MongoDB",
                },
            },
            res,
            next,
        );

        assert.equal(next.mock.callCount(), 1);

        assert.equal(next.mock.calls[0].arguments[0].statusCode, 400);
    });

    it("should return 200 for bulk updates", async () => {
        mock.method(Article, "updateMany", () =>
            createQuery({
                acknowledged: true,
                matchedCount: 3,
                modifiedCount: 3,
            }),
        );

        const res = createResponse();
        const next = mock.fn();

        await updateDatabaseArticles(
            {
                body: {
                    ids: [5, 6, 7],
                    updates: {
                        category: "MongoDB",
                    },
                },
            },
            res,
            next,
        );

        assert.equal(res.statusCode, 200);
        assert.equal(res.body.success, true);
        assert.equal(res.body.modifiedCount, 3);
        assert.equal(next.mock.callCount(), 0);
    });

    it("should forward bulk validation errors", async () => {
        const res = createResponse();
        const next = mock.fn();

        await updateDatabaseArticles(
            {
                body: {
                    ids: [],
                    updates: {
                        category: "MongoDB",
                    },
                },
            },
            res,
            next,
        );

        assert.equal(next.mock.callCount(), 1);

        assert.equal(next.mock.calls[0].arguments[0].statusCode, 400);
    });
});
