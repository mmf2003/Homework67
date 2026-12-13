import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { parseArticleQuery } from "../src/utils/articleQuery.js";

describe("Article Query Parser", () => {
    describe("Default values", () => {
        it("should return default query options", () => {
            const result = parseArticleQuery();

            assert.equal(result.search, "");
            assert.equal(result.category, "");
            assert.equal(result.author, "");
            assert.equal(result.sort, "id_asc");
            assert.equal(result.limit, 6);
            assert.equal(result.page, 1);
        });

        it("should return an empty filter by default", () => {
            const result = parseArticleQuery({});

            assert.deepEqual(result.filter, {});
        });

        it("should return default sorting", () => {
            const result = parseArticleQuery();

            assert.deepEqual(result.sortOptions, {
                id: 1,
            });
        });
    });

    describe("Search", () => {
        it("should normalize search text", () => {
            const result = parseArticleQuery({
                search: "  Node.js  ",
            });

            assert.equal(result.search, "Node.js");
        });

        it("should search title, description and content", () => {
            const result = parseArticleQuery({
                search: "Express",
            });

            assert.equal(result.filter.$or.length, 3);

            assert.ok(result.filter.$or[0].title instanceof RegExp);

            assert.ok(result.filter.$or[1].description instanceof RegExp);

            assert.ok(result.filter.$or[2].content instanceof RegExp);
        });

        it("should perform case-insensitive search", () => {
            const result = parseArticleQuery({
                search: "express",
            });

            const regex = result.filter.$or[0].title;

            assert.equal(regex.test("Express.js"), true);
            assert.equal(regex.test("EXPRESS"), true);
        });

        it("should escape regular expression characters", () => {
            const result = parseArticleQuery({
                search: "Node.js",
            });

            const regex = result.filter.$or[0].title;

            assert.equal(regex.test("Node.js"), true);
            assert.equal(regex.test("NodeXjs"), false);
        });

        it("should treat wildcard characters as literal text", () => {
            const result = parseArticleQuery({
                search: ".*",
            });

            const regex = result.filter.$or[0].title;

            assert.equal(regex.test("Express"), false);
            assert.equal(regex.test(".*"), true);
        });

        it("should ignore empty search", () => {
            const result = parseArticleQuery({
                search: "   ",
            });

            assert.equal(result.search, "");
            assert.deepEqual(result.filter, {});
        });

        it("should limit search length to 100 characters", () => {
            const result = parseArticleQuery({
                search: "a".repeat(200),
            });

            assert.equal(result.search.length, 100);
        });

        it("should ignore non-string search values", () => {
            const result = parseArticleQuery({
                search: ["Node", "Express"],
            });

            assert.equal(result.search, "");
            assert.deepEqual(result.filter, {});
        });
    });

    describe("Category and author filters", () => {
        it("should filter articles by category", () => {
            const result = parseArticleQuery({
                category: "Backend",
            });

            assert.deepEqual(result.filter, {
                category: "Backend",
            });
        });

        it("should filter articles by author", () => {
            const result = parseArticleQuery({
                author: "Alex Johnson",
            });

            assert.deepEqual(result.filter, {
                author: "Alex Johnson",
            });
        });

        it("should combine category and author filters", () => {
            const result = parseArticleQuery({
                category: "Backend",
                author: "Alex Johnson",
            });

            assert.deepEqual(result.filter, {
                category: "Backend",
                author: "Alex Johnson",
            });
        });

        it("should combine search and filters", () => {
            const result = parseArticleQuery({
                search: "Node",
                category: "Backend",
                author: "Alex Johnson",
            });

            assert.equal(result.filter.$or.length, 3);
            assert.equal(result.filter.category, "Backend");
            assert.equal(result.filter.author, "Alex Johnson");
        });

        it("should trim filter values", () => {
            const result = parseArticleQuery({
                category: "  Backend  ",
                author: "  Alex Johnson  ",
            });

            assert.equal(result.category, "Backend");
            assert.equal(result.author, "Alex Johnson");
        });

        it("should ignore object-based filter values", () => {
            const result = parseArticleQuery({
                category: { $ne: null },
                author: { $gt: "" },
            });

            assert.deepEqual(result.filter, {});
        });
    });

    describe("Sorting", () => {
        const sortCases = [
            ["id_asc", { id: 1 }],
            ["id_desc", { id: -1 }],
            ["newest", { createdAt: -1, id: 1 }],
            ["oldest", { createdAt: 1, id: 1 }],
            ["title_asc", { title: 1, id: 1 }],
            ["title_desc", { title: -1, id: 1 }],
        ];

        for (const [sort, expected] of sortCases) {
            it(`should support ${sort} sorting`, () => {
                const result = parseArticleQuery({ sort });

                assert.equal(result.sort, sort);
                assert.deepEqual(result.sortOptions, expected);
            });
        }

        it("should reject unknown sorting options", () => {
            const result = parseArticleQuery({
                sort: "invalid",
            });

            assert.equal(result.sort, "id_asc");
        });

        it("should reject prototype properties", () => {
            const result = parseArticleQuery({
                sort: "__proto__",
            });

            assert.equal(result.sort, "id_asc");
        });
    });

    describe("Pagination", () => {
        for (const limit of [2, 6, 12, 24]) {
            it(`should accept page size ${limit}`, () => {
                const result = parseArticleQuery({
                    limit: String(limit),
                });

                assert.equal(result.limit, limit);
            });
        }

        for (const limit of ["0", "-1", "999", "abc"]) {
            it(`should reject invalid limit ${limit}`, () => {
                const result = parseArticleQuery({ limit });

                assert.equal(result.limit, 6);
            });
        }

        it("should accept a valid page number", () => {
            const result = parseArticleQuery({
                page: "3",
            });

            assert.equal(result.page, 3);
        });

        for (const page of ["0", "-1", "1.5", "abc"]) {
            it(`should reject invalid page ${page}`, () => {
                const result = parseArticleQuery({ page });

                assert.equal(result.page, 1);
            });
        }

        it("should limit page number to 10000", () => {
            const result = parseArticleQuery({
                page: "999999",
            });

            assert.equal(result.page, 10000);
        });

        it("should reject unsafe integer page numbers", () => {
            const result = parseArticleQuery({
                page: "99999999999999999999",
            });

            assert.equal(result.page, 1);
        });
    });
});
