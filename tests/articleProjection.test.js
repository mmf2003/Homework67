import { describe, it, afterEach, mock } from "node:test";

import assert from "node:assert/strict";

import Article from "../src/models/Article.js";

import { parseArticleProjection } from "../src/utils/articleProjection.js";

import {
    getArticleById,
    getFilteredArticles,
} from "../src/services/articleService.js";

import {
    getDatabaseArticles,
    getDatabaseArticleById,
} from "../src/controllers/databaseController.js";

function createQuery(result) {
    return {
        sort() {
            return this;
        },

        skip() {
            return this;
        },

        limit() {
            return this;
        },

        select: mock.fn(function () {
            return this;
        }),

        lean() {
            return this;
        },

        async exec() {
            return result;
        },
    };
}

function mockListQueries(articles = []) {
    mock.method(Article, "countDocuments", () => createQuery(articles.length));

    mock.method(Article, "distinct", () => createQuery([]));

    const query = createQuery(articles);

    const find = mock.method(Article, "find", () => query);

    return { query, find };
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

describe("Article Projection Validation", () => {
    it("should return null without projection", () => {
        assert.equal(parseArticleProjection(undefined), null);
    });

    it("should parse a single field", () => {
        assert.deepEqual(parseArticleProjection("title"), {
            title: 1,
            _id: 0,
        });
    });

    it("should parse multiple fields", () => {
        assert.deepEqual(parseArticleProjection("id,title,author"), {
            id: 1,
            title: 1,
            author: 1,
            _id: 0,
        });
    });

    it("should include MongoDB ObjectId when requested", () => {
        assert.deepEqual(parseArticleProjection("_id,title"), {
            _id: 1,
            title: 1,
        });
    });

    it("should trim field names", () => {
        assert.deepEqual(parseArticleProjection(" id , title "), {
            id: 1,
            title: 1,
            _id: 0,
        });
    });

    it("should remove duplicate fields", () => {
        assert.deepEqual(parseArticleProjection("id,id,title,title"), {
            id: 1,
            title: 1,
            _id: 0,
        });
    });

    it("should support timestamps", () => {
        assert.deepEqual(parseArticleProjection("createdAt,updatedAt"), {
            createdAt: 1,
            updatedAt: 1,
            _id: 0,
        });
    });

    it("should reject unknown fields", () => {
        assert.throws(
            () => parseArticleProjection("unknown"),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject password fields", () => {
        assert.throws(
            () => parseArticleProjection("password"),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject mixed valid and invalid fields", () => {
        assert.throws(
            () => parseArticleProjection("id,title,password"),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject empty strings", () => {
        assert.throws(
            () => parseArticleProjection(""),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject whitespace-only strings", () => {
        assert.throws(
            () => parseArticleProjection("   "),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject arrays", () => {
        assert.throws(
            () => parseArticleProjection(["id", "title"]),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject objects", () => {
        assert.throws(
            () =>
                parseArticleProjection({
                    title: 1,
                }),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject MongoDB operators", () => {
        assert.throws(
            () => parseArticleProjection("$where"),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject exclusion syntax", () => {
        assert.throws(
            () => parseArticleProjection("-content"),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject nested fields", () => {
        assert.throws(
            () => parseArticleProjection("author.name"),
            (error) => error.statusCode === 400,
        );
    });

    it("should reject prototype properties", () => {
        assert.throws(
            () => parseArticleProjection("__proto__"),
            (error) => error.statusCode === 400,
        );
    });
});

describe("Article Projection Service", () => {
    it("should apply projection to a single article", async () => {
        const query = createQuery({
            id: 4,
            title: "MongoDB Guide",
        });

        mock.method(Article, "findOne", () => query);

        const result = await getArticleById(4, "id,title");

        assert.deepEqual(result, {
            id: 4,
            title: "MongoDB Guide",
        });

        assert.deepEqual(query.select.mock.calls[0].arguments, [
            {
                id: 1,
                title: 1,
                _id: 0,
            },
        ]);
    });

    it("should not apply projection by default", async () => {
        const query = createQuery({
            id: 4,
            title: "MongoDB Guide",
            author: "David Smith",
        });

        mock.method(Article, "findOne", () => query);

        await getArticleById(4);

        assert.equal(query.select.mock.callCount(), 0);
    });

    it("should validate fields before database access", async () => {
        const findOne = mock.method(Article, "findOne", () => {
            throw new Error("Unexpected database call");
        });

        await assert.rejects(
            getArticleById(4, "password"),
            (error) => error.statusCode === 400,
        );

        assert.equal(findOne.mock.callCount(), 0);
    });

    it("should apply projection to article lists", async () => {
        const { query } = mockListQueries([
            {
                id: 1,
                title: "Node.js Guide",
            },
        ]);

        const result = await getFilteredArticles({
            fields: "id,title",
        });

        assert.deepEqual(query.select.mock.calls[0].arguments, [
            {
                id: 1,
                title: 1,
                _id: 0,
            },
        ]);

        assert.equal(result.articles.length, 1);
    });

    it("should combine filtering and projection", async () => {
        const { query, find } = mockListQueries([
            {
                id: 1,
                title: "Node.js Guide",
            },
        ]);

        await getFilteredArticles({
            category: "Backend",
            fields: "id,title",
        });

        assert.deepEqual(find.mock.calls[0].arguments, [
            {
                category: "Backend",
            },
        ]);

        assert.deepEqual(query.select.mock.calls[0].arguments, [
            {
                id: 1,
                title: 1,
                _id: 0,
            },
        ]);
    });

    it("should preserve pagination", async () => {
        mockListQueries([{ id: 1 }, { id: 2 }]);

        const result = await getFilteredArticles({
            fields: "id",
            limit: "2",
            page: "1",
        });

        assert.equal(result.pagination.page, 1);

        assert.equal(result.pagination.limit, 2);

        assert.equal(result.pagination.filteredTotal, 2);
    });

    it("should reject invalid list projections before database access", async () => {
        const countDocuments = mock.method(Article, "countDocuments", () => {
            throw new Error("Unexpected database call");
        });

        await assert.rejects(
            getFilteredArticles({
                fields: "password",
            }),
            (error) => error.statusCode === 400,
        );

        assert.equal(countDocuments.mock.callCount(), 0);
    });
});

describe("Article Projection Controller", () => {
    it("should return projected article fields", async () => {
        mock.method(Article, "findOne", () =>
            createQuery({
                id: 4,
                title: "MongoDB Guide",
            }),
        );

        const res = createResponse();

        await getDatabaseArticleById(
            {
                params: {
                    id: "4",
                },

                query: {
                    fields: "id,title",
                },
            },
            res,
        );

        assert.equal(res.statusCode, 200);
        assert.equal(res.body.success, true);

        assert.deepEqual(res.body.article, {
            id: 4,
            title: "MongoDB Guide",
        });
    });

    it("should return 400 for invalid fields", async () => {
        const res = createResponse();

        await getDatabaseArticleById(
            {
                params: {
                    id: "4",
                },

                query: {
                    fields: "password",
                },
            },
            res,
        );

        assert.equal(res.statusCode, 400);
        assert.equal(res.body.success, false);
    });

    it("should return projected article lists", async () => {
        mockListQueries([
            {
                id: 1,
                title: "Node.js Guide",
            },
        ]);

        const res = createResponse();

        await getDatabaseArticles(
            {
                query: {
                    fields: "id,title",
                },
            },
            res,
        );

        assert.equal(res.statusCode, 200);
        assert.equal(res.body.success, true);
        assert.equal(res.body.count, 1);
    });

    it("should return 400 for invalid list projections", async () => {
        const res = createResponse();

        await getDatabaseArticles(
            {
                query: {
                    fields: "$where",
                },
            },
            res,
        );

        assert.equal(res.statusCode, 400);
        assert.equal(res.body.success, false);
    });

    it("should return 404 for missing projected articles", async () => {
        mock.method(Article, "findOne", () => createQuery(null));

        const res = createResponse();

        await getDatabaseArticleById(
            {
                params: {
                    id: "999",
                },

                query: {
                    fields: "id,title",
                },
            },
            res,
        );

        assert.equal(res.statusCode, 404);
        assert.equal(res.body.success, false);
    });
});
