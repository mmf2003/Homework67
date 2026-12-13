import { describe, it, afterEach, mock } from "node:test";

import assert from "node:assert/strict";

import Article from "../src/models/Article.js";

import {
    renderDatabaseArticles,
    renderDatabaseArticleById,
    getDatabaseArticles,
    getDatabaseArticleById,
} from "../src/controllers/databaseController.js";

const article = {
    id: 1,
    title: "Getting Started with Node.js",
    description: "Introduction to Node.js.",
    content: "Node.js is a JavaScript runtime.",
    author: "Alex Johnson",
    category: "Backend",
};

function createResponse() {
    const res = {
        statusCode: 200,
        body: null,
        view: null,
        data: null,

        status: mock.fn((code) => {
            res.statusCode = code;
            return res;
        }),

        json: mock.fn((body) => {
            res.body = body;
            return res;
        }),

        render: mock.fn((view, data) => {
            res.view = view;
            res.data = data;
            return res;
        }),
    };

    return res;
}

function createQuery(result, error = null) {
    const query = {
        sort: () => query,
        skip: () => query,
        limit: () => query,
        lean: () => query,

        exec: async () => {
            if (error) {
                throw error;
            }

            return result;
        },
    };

    return query;
}

function mockArticleList(results = [article]) {
    mock.method(Article, "find", () => createQuery(results));

    mock.method(Article, "countDocuments", () => createQuery(results.length));

    mock.method(Article, "distinct", (field) =>
        createQuery(results.length ? [article[field]] : []),
    );
}

function mockListError() {
    mock.method(Article, "countDocuments", () =>
        createQuery(null, new Error("Database unavailable")),
    );

    mock.method(Article, "distinct", () => createQuery([]));
}

afterEach(() => {
    mock.restoreAll();
});

describe("Database Controller", () => {
    describe("Render article list", () => {
        it("should render database articles page", async () => {
            mockArticleList();

            const req = { query: {} };
            const res = createResponse();

            await renderDatabaseArticles(req, res);

            assert.equal(res.statusCode, 200);
            assert.equal(res.view, "ejs/database.ejs");
            assert.equal(res.data.articles.length, 1);
            assert.equal(res.data.totalArticles, 1);
        });

        it("should render an empty article list", async () => {
            mockArticleList([]);

            const res = createResponse();

            await renderDatabaseArticles({ query: {} }, res);

            assert.deepEqual(res.data.articles, []);
            assert.equal(res.data.totalArticles, 0);
        });

        it("should preserve filters in pagination URLs", async () => {
            mockArticleList();

            const res = createResponse();

            await renderDatabaseArticles(
                {
                    query: {
                        search: "Node.js",
                        category: "Backend",
                        author: "Alex Johnson",
                        sort: "title_asc",
                        limit: "2",
                    },
                },
                res,
            );

            const url = new URL(res.data.buildPageUrl(2), "http://localhost");

            assert.equal(url.pathname, "/database/articles");
            assert.equal(url.searchParams.get("search"), "Node.js");
            assert.equal(url.searchParams.get("category"), "Backend");
            assert.equal(url.searchParams.get("author"), "Alex Johnson");
            assert.equal(url.searchParams.get("sort"), "title_asc");
            assert.equal(url.searchParams.get("limit"), "2");
            assert.equal(url.searchParams.get("page"), "2");
        });

        it("should render error page when database fails", async () => {
            mockListError();

            const res = createResponse();

            await renderDatabaseArticles({ query: {} }, res);

            assert.equal(res.statusCode, 500);
            assert.equal(res.view, "ejs/databaseError.ejs");
            assert.equal(res.data.status, 500);
        });
    });

    describe("Render single article", () => {
        it("should render an article details page", async () => {
            mock.method(Article, "findOne", () => createQuery(article));

            const res = createResponse();

            await renderDatabaseArticleById({ params: { id: "1" } }, res);

            assert.equal(res.statusCode, 200);
            assert.equal(res.view, "ejs/databaseArticle.ejs");
            assert.deepEqual(res.data.article, article);
        });

        it("should render 404 for a missing article", async () => {
            mock.method(Article, "findOne", () => createQuery(null));

            const res = createResponse();

            await renderDatabaseArticleById({ params: { id: "999" } }, res);

            assert.equal(res.statusCode, 404);
            assert.equal(res.data.message, "Article not found.");
        });

        for (const id of ["abc", "0", "-1", "1.5"]) {
            it(`should reject invalid HTML article ID ${id}`, async () => {
                const res = createResponse();

                await renderDatabaseArticleById({ params: { id } }, res);

                assert.equal(res.statusCode, 400);
                assert.equal(res.view, "ejs/databaseError.ejs");
                assert.equal(res.data.message, "Invalid article ID.");
            });
        }

        it("should render 500 on database error", async () => {
            mock.method(Article, "findOne", () =>
                createQuery(null, new Error("Query failed")),
            );

            const res = createResponse();

            await renderDatabaseArticleById({ params: { id: "1" } }, res);

            assert.equal(res.statusCode, 500);
            assert.equal(res.view, "ejs/databaseError.ejs");
        });
    });

    describe("JSON article list", () => {
        it("should return articles as JSON", async () => {
            mockArticleList();

            const res = createResponse();

            await getDatabaseArticles({ query: {} }, res);

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.source, "MongoDB Atlas");
            assert.equal(res.body.count, 1);
            assert.equal(res.body.articles.length, 1);
        });

        it("should include pagination metadata", async () => {
            mockArticleList();

            const res = createResponse();

            await getDatabaseArticles({ query: { limit: "2" } }, res);

            assert.equal(res.body.pagination.limit, 2);
            assert.equal(res.body.pagination.page, 1);
            assert.equal(res.body.pagination.totalPages, 1);
        });

        it("should return an empty JSON article list", async () => {
            mockArticleList([]);

            const res = createResponse();

            await getDatabaseArticles({ query: {} }, res);

            assert.equal(res.body.success, true);
            assert.equal(res.body.count, 0);
            assert.deepEqual(res.body.articles, []);
        });

        it("should return JSON error on database failure", async () => {
            mockListError();

            const res = createResponse();

            await getDatabaseArticles({ query: {} }, res);

            assert.equal(res.statusCode, 500);
            assert.equal(res.body.success, false);
        });
    });

    describe("JSON single article", () => {
        it("should return a single article", async () => {
            mock.method(Article, "findOne", () => createQuery(article));

            const res = createResponse();

            await getDatabaseArticleById({ params: { id: "1" } }, res);

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.success, true);
            assert.deepEqual(res.body.article, article);
        });

        it("should return 404 for a missing article", async () => {
            mock.method(Article, "findOne", () => createQuery(null));

            const res = createResponse();

            await getDatabaseArticleById({ params: { id: "999" } }, res);

            assert.equal(res.statusCode, 404);
            assert.equal(res.body.success, false);
            assert.equal(res.body.message, "Article not found.");
        });

        for (const id of ["abc", "0", "-1", "1.5", "99999999999999999999"]) {
            it(`should reject invalid JSON article ID ${id}`, async () => {
                const res = createResponse();

                await getDatabaseArticleById({ params: { id } }, res);

                assert.equal(res.statusCode, 400);
                assert.equal(res.body.success, false);
                assert.equal(res.body.message, "Invalid article ID.");
            });
        }

        it("should return 500 on database error", async () => {
            mock.method(Article, "findOne", () =>
                createQuery(null, new Error("Query failed")),
            );

            const res = createResponse();

            await getDatabaseArticleById({ params: { id: "1" } }, res);

            assert.equal(res.statusCode, 500);
            assert.equal(res.body.success, false);
        });
    });
});
