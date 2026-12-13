import { describe, it, afterEach, mock } from "node:test";

import assert from "node:assert/strict";

import Article from "../src/models/Article.js";

import {
    getAllArticles,
    getArticleById,
    countArticles,
    getArticleCategories,
    getArticleAuthors,
    getFilteredArticles,
} from "../src/services/articleService.js";

const articles = [
    {
        id: 1,
        title: "Getting Started with Node.js",
        author: "Alex Johnson",
        category: "Backend",
    },
    {
        id: 2,
        title: "Understanding Express.js",
        author: "Emma Wilson",
        category: "Frameworks",
    },
    {
        id: 3,
        title: "Template Engines in Express",
        author: "Michael Brown",
        category: "Frontend",
    },
];

// Create a mock Mongoose query.
function createQuery(result) {
    const query = {
        sort: mock.fn(() => query),
        skip: mock.fn(() => query),
        limit: mock.fn(() => query),
        lean: mock.fn(() => query),
        exec: mock.fn(async () => result),
    };

    return query;
}

function mockFilteredQueries({
    total = 3,
    filteredTotal = 3,
    results = articles,
} = {}) {
    mock.method(Article, "countDocuments", (filter) =>
        createQuery(filter === undefined ? total : filteredTotal),
    );

    mock.method(Article, "distinct", (field) => {
        if (field === "category") {
            return createQuery(["Frontend", "Backend", "Frameworks"]);
        }

        return createQuery(["Michael Brown", "Alex Johnson", "Emma Wilson"]);
    });

    const query = createQuery(results);

    mock.method(Article, "find", () => query);

    return query;
}

afterEach(() => {
    mock.restoreAll();
});

describe("Article Service", () => {
    describe("Get all articles", () => {
        it("should return all articles", async () => {
            const query = createQuery(articles);

            mock.method(Article, "find", () => query);

            const result = await getAllArticles();

            assert.deepEqual(result, articles);

            assert.deepEqual(query.sort.mock.calls[0].arguments, [{ id: 1 }]);

            assert.equal(query.lean.mock.callCount(), 1);
            assert.equal(query.exec.mock.callCount(), 1);
        });

        it("should return an empty array", async () => {
            mock.method(Article, "find", () => createQuery([]));

            assert.deepEqual(await getAllArticles(), []);
        });

        it("should propagate database errors", async () => {
            const query = createQuery([]);

            query.exec = mock.fn(async () => {
                throw new Error("Database unavailable");
            });

            mock.method(Article, "find", () => query);

            await assert.rejects(getAllArticles(), /Database unavailable/);
        });
    });

    describe("Get article by ID", () => {
        it("should return an article by ID", async () => {
            const findOne = mock.method(Article, "findOne", () =>
                createQuery(articles[0]),
            );

            const result = await getArticleById(1);

            assert.deepEqual(result, articles[0]);

            assert.deepEqual(findOne.mock.calls[0].arguments, [{ id: 1 }]);
        });

        it("should return null when article is not found", async () => {
            mock.method(Article, "findOne", () => createQuery(null));

            assert.equal(await getArticleById(999), null);
        });

        it("should propagate findOne errors", async () => {
            const query = createQuery(null);

            query.exec = mock.fn(async () => {
                throw new Error("Query failed");
            });

            mock.method(Article, "findOne", () => query);

            await assert.rejects(getArticleById(1), /Query failed/);
        });
    });

    describe("Count articles", () => {
        it("should return total article count", async () => {
            mock.method(Article, "countDocuments", () => createQuery(3));

            assert.equal(await countArticles(), 3);
        });

        it("should return zero for an empty collection", async () => {
            mock.method(Article, "countDocuments", () => createQuery(0));

            assert.equal(await countArticles(), 0);
        });
    });

    describe("Categories and authors", () => {
        it("should return sorted categories", async () => {
            mock.method(Article, "distinct", () =>
                createQuery(["Frontend", "Backend", "Frameworks"]),
            );

            assert.deepEqual(await getArticleCategories(), [
                "Backend",
                "Frameworks",
                "Frontend",
            ]);
        });

        it("should return sorted authors", async () => {
            mock.method(Article, "distinct", () =>
                createQuery(["Michael Brown", "Alex Johnson", "Emma Wilson"]),
            );

            assert.deepEqual(await getArticleAuthors(), [
                "Alex Johnson",
                "Emma Wilson",
                "Michael Brown",
            ]);
        });
    });

    describe("Filtered articles", () => {
        it("should return default pagination", async () => {
            mockFilteredQueries();

            const result = await getFilteredArticles();

            assert.equal(result.articles.length, 3);
            assert.equal(result.pagination.page, 1);
            assert.equal(result.pagination.limit, 6);
            assert.equal(result.pagination.totalArticles, 3);
            assert.equal(result.pagination.filteredTotal, 3);
            assert.equal(result.pagination.totalPages, 1);
        });

        it("should apply category filter", async () => {
            mockFilteredQueries({
                filteredTotal: 1,
                results: [articles[0]],
            });

            const result = await getFilteredArticles({
                category: "Backend",
            });

            assert.equal(result.articles.length, 1);

            assert.deepEqual(Article.find.mock.calls[0].arguments, [
                { category: "Backend" },
            ]);
        });

        it("should apply author filter", async () => {
            mockFilteredQueries({
                filteredTotal: 1,
                results: [articles[0]],
            });

            await getFilteredArticles({
                author: "Alex Johnson",
            });

            assert.deepEqual(Article.find.mock.calls[0].arguments, [
                { author: "Alex Johnson" },
            ]);
        });

        it("should apply search filter", async () => {
            mockFilteredQueries({
                filteredTotal: 1,
                results: [articles[0]],
            });

            await getFilteredArticles({
                search: "Node.js",
            });

            const filter = Article.find.mock.calls[0].arguments[0];

            assert.equal(filter.$or.length, 3);
        });

        it("should apply descending sorting", async () => {
            const query = mockFilteredQueries();

            await getFilteredArticles({
                sort: "id_desc",
            });

            assert.deepEqual(query.sort.mock.calls[0].arguments, [{ id: -1 }]);
        });

        it("should calculate first page correctly", async () => {
            const query = mockFilteredQueries({
                results: articles.slice(0, 2),
            });

            const result = await getFilteredArticles({
                limit: "2",
                page: "1",
            });

            assert.equal(result.pagination.page, 1);
            assert.equal(result.pagination.totalPages, 2);
            assert.equal(result.pagination.hasPreviousPage, false);
            assert.equal(result.pagination.hasNextPage, true);
            assert.equal(result.pagination.startIndex, 1);
            assert.equal(result.pagination.endIndex, 2);

            assert.deepEqual(query.skip.mock.calls[0].arguments, [0]);

            assert.deepEqual(query.limit.mock.calls[0].arguments, [2]);
        });

        it("should calculate second page correctly", async () => {
            const query = mockFilteredQueries({
                results: [articles[2]],
            });

            const result = await getFilteredArticles({
                limit: "2",
                page: "2",
            });

            assert.equal(result.pagination.page, 2);
            assert.equal(result.pagination.hasPreviousPage, true);
            assert.equal(result.pagination.hasNextPage, false);
            assert.equal(result.pagination.startIndex, 3);
            assert.equal(result.pagination.endIndex, 3);

            assert.deepEqual(query.skip.mock.calls[0].arguments, [2]);
        });

        it("should clamp page number to the last page", async () => {
            mockFilteredQueries({
                results: [articles[2]],
            });

            const result = await getFilteredArticles({
                limit: "2",
                page: "999",
            });

            assert.equal(result.pagination.page, 2);
        });

        it("should handle empty search results", async () => {
            mockFilteredQueries({
                filteredTotal: 0,
                results: [],
            });

            const result = await getFilteredArticles({
                search: "notfound",
            });

            assert.deepEqual(result.articles, []);
            assert.equal(result.pagination.totalArticles, 3);
            assert.equal(result.pagination.filteredTotal, 0);
            assert.equal(result.pagination.totalPages, 1);
            assert.equal(result.pagination.startIndex, 0);
            assert.equal(result.pagination.endIndex, 0);
        });

        it("should handle an empty collection", async () => {
            mockFilteredQueries({
                total: 0,
                filteredTotal: 0,
                results: [],
            });

            const result = await getFilteredArticles();

            assert.equal(result.pagination.totalArticles, 0);
            assert.equal(result.pagination.page, 1);
            assert.equal(result.pagination.totalPages, 1);
        });

        it("should return available filters", async () => {
            mockFilteredQueries();

            const result = await getFilteredArticles();

            assert.equal(result.categories.length, 3);
            assert.equal(result.authors.length, 3);
            assert.equal(result.filters.sort, "id_asc");
            assert.equal(result.filters.limit, 6);
        });

        it("should propagate countDocuments errors", async () => {
            const query = createQuery(0);

            query.exec = mock.fn(async () => {
                throw new Error("Count failed");
            });

            mock.method(Article, "countDocuments", () => query);

            mock.method(Article, "distinct", () => createQuery([]));

            await assert.rejects(getFilteredArticles(), /Count failed/);
        });
    });
});
