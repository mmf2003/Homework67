import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { ApiError } from "../src/utils/ApiError.js";

import {
    MAX_BULK_SIZE,
    validateArticleId,
    validateArticleIds,
    validateCreateArticle,
    validateCreateManyArticles,
    validateUpdateArticle,
    validateUpdateManyArticles,
    validateReplaceArticle,
    validateDeleteManyArticles,
} from "../src/utils/articleValidation.js";

const validArticle = {
    id: 1,
    title: "Node.js Guide",
    description: "Introduction to Node.js.",
    content: "Node.js is a JavaScript runtime.",
    author: "Alex Johnson",
    category: "Backend",
};

function assertBadRequest(callback) {
    assert.throws(callback, (error) => {
        return error instanceof ApiError && error.statusCode === 400;
    });
}

describe("Article CRUD Validation", () => {
    describe("Article ID", () => {
        for (const id of [1, 10, "1", "100"]) {
            it(`should accept valid ID ${id}`, () => {
                assert.equal(validateArticleId(id), Number(id));
            });
        }

        for (const id of [
            0,
            -1,
            1.5,
            "abc",
            "1.5",
            "",
            null,
            undefined,
            true,
            {},
            [],
            Number.MAX_SAFE_INTEGER + 1,
        ]) {
            it(`should reject invalid ID ${String(id)}`, () => {
                assertBadRequest(() => validateArticleId(id));
            });
        }
    });

    describe("Create article", () => {
        it("should validate a complete article", () => {
            assert.deepEqual(validateCreateArticle(validArticle), validArticle);
        });

        it("should trim string fields", () => {
            const result = validateCreateArticle({
                ...validArticle,
                title: "  Node.js Guide  ",
            });

            assert.equal(result.title, "Node.js Guide");
        });

        for (const field of Object.keys(validArticle)) {
            it(`should reject missing ${field}`, () => {
                const data = { ...validArticle };

                delete data[field];

                assertBadRequest(() => validateCreateArticle(data));
            });
        }

        it("should reject unknown fields", () => {
            assertBadRequest(() =>
                validateCreateArticle({
                    ...validArticle,
                    password: "secret",
                }),
            );
        });

        it("should reject a short title", () => {
            assertBadRequest(() =>
                validateCreateArticle({
                    ...validArticle,
                    title: "A",
                }),
            );
        });

        it("should reject a long title", () => {
            assertBadRequest(() =>
                validateCreateArticle({
                    ...validArticle,
                    title: "a".repeat(201),
                }),
            );
        });

        it("should reject invalid string types", () => {
            assertBadRequest(() =>
                validateCreateArticle({
                    ...validArticle,
                    title: 123,
                }),
            );
        });

        it("should reject array request body", () => {
            assertBadRequest(() => validateCreateArticle([]));
        });
    });

    describe("Create many articles", () => {
        it("should validate multiple articles", () => {
            const result = validateCreateManyArticles({
                articles: [
                    validArticle,
                    {
                        ...validArticle,
                        id: 2,
                    },
                ],
            });

            assert.equal(result.length, 2);
        });

        it("should reject duplicate IDs", () => {
            assertBadRequest(() =>
                validateCreateManyArticles({
                    articles: [validArticle, validArticle],
                }),
            );
        });

        it("should reject an empty array", () => {
            assertBadRequest(() =>
                validateCreateManyArticles({
                    articles: [],
                }),
            );
        });

        it("should reject non-array articles", () => {
            assertBadRequest(() =>
                validateCreateManyArticles({
                    articles: {},
                }),
            );
        });

        it("should reject excessive bulk size", () => {
            const articles = Array.from(
                { length: MAX_BULK_SIZE + 1 },
                (_, index) => ({
                    ...validArticle,
                    id: index + 1,
                }),
            );

            assertBadRequest(() =>
                validateCreateManyArticles({
                    articles,
                }),
            );
        });
    });

    describe("Update article", () => {
        it("should validate a partial update", () => {
            assert.deepEqual(
                validateUpdateArticle({
                    title: "Updated article",
                }),
                {
                    title: "Updated article",
                },
            );
        });

        it("should validate multiple fields", () => {
            assert.deepEqual(
                validateUpdateArticle({
                    title: "Updated article",
                    category: "Frontend",
                }),
                {
                    title: "Updated article",
                    category: "Frontend",
                },
            );
        });

        it("should reject empty updates", () => {
            assertBadRequest(() => validateUpdateArticle({}));
        });

        it("should reject article ID updates", () => {
            assertBadRequest(() =>
                validateUpdateArticle({
                    id: 999,
                }),
            );
        });

        it("should reject timestamp updates", () => {
            assertBadRequest(() =>
                validateUpdateArticle({
                    createdAt: new Date(),
                }),
            );
        });

        it("should reject MongoDB operators", () => {
            assertBadRequest(() =>
                validateUpdateArticle({
                    $set: {
                        title: "Injected title",
                    },
                }),
            );
        });

        it("should reject nested objects", () => {
            assertBadRequest(() =>
                validateUpdateArticle({
                    title: {
                        $ne: null,
                    },
                }),
            );
        });
    });

    describe("Article ID lists", () => {
        it("should normalize numeric IDs", () => {
            assert.deepEqual(validateArticleIds(["1", 2, "3"]), [1, 2, 3]);
        });

        it("should remove duplicate IDs", () => {
            assert.deepEqual(validateArticleIds([1, 1, "1", 2]), [1, 2]);
        });

        it("should reject empty ID lists", () => {
            assertBadRequest(() => validateArticleIds([]));
        });

        it("should reject non-array values", () => {
            assertBadRequest(() => validateArticleIds("1,2,3"));
        });

        it("should reject invalid IDs in a list", () => {
            assertBadRequest(() => validateArticleIds([1, -2]));
        });

        it("should reject excessive ID lists", () => {
            assertBadRequest(() =>
                validateArticleIds(
                    Array.from(
                        { length: MAX_BULK_SIZE + 1 },
                        (_, index) => index + 1,
                    ),
                ),
            );
        });
    });

    describe("Update many articles", () => {
        it("should validate bulk updates", () => {
            const result = validateUpdateManyArticles({
                ids: [1, 2],
                updates: {
                    category: "Frontend",
                },
            });

            assert.deepEqual(result, {
                ids: [1, 2],
                updates: {
                    category: "Frontend",
                },
            });
        });

        it("should reject empty IDs", () => {
            assertBadRequest(() =>
                validateUpdateManyArticles({
                    ids: [],
                    updates: {
                        category: "Frontend",
                    },
                }),
            );
        });

        it("should reject empty updates", () => {
            assertBadRequest(() =>
                validateUpdateManyArticles({
                    ids: [1, 2],
                    updates: {},
                }),
            );
        });

        it("should reject arbitrary database filters", () => {
            assertBadRequest(() =>
                validateUpdateManyArticles({
                    filter: {},
                    updates: {
                        category: "Frontend",
                    },
                }),
            );
        });
    });

    describe("Replace article", () => {
        it("should validate a full replacement", () => {
            assert.deepEqual(
                validateReplaceArticle(1, validArticle),
                validArticle,
            );
        });

        it("should use ID from route parameters", () => {
            const data = { ...validArticle };

            delete data.id;

            const result = validateReplaceArticle("1", data);

            assert.equal(result.id, 1);
        });

        it("should reject changing article ID", () => {
            assertBadRequest(() =>
                validateReplaceArticle(1, {
                    ...validArticle,
                    id: 2,
                }),
            );
        });

        it("should reject incomplete replacement", () => {
            assertBadRequest(() =>
                validateReplaceArticle(1, {
                    title: "New article",
                }),
            );
        });
    });

    describe("Delete many articles", () => {
        it("should validate IDs for deletion", () => {
            const result = validateDeleteManyArticles({
                ids: [1, 2, 3],
            });

            assert.deepEqual(result, {
                ids: [1, 2, 3],
            });
        });

        it("should reject empty deletion request", () => {
            assertBadRequest(() => validateDeleteManyArticles({}));
        });

        it("should reject empty ID list", () => {
            assertBadRequest(() =>
                validateDeleteManyArticles({
                    ids: [],
                }),
            );
        });

        it("should reject arbitrary deletion filters", () => {
            assertBadRequest(() =>
                validateDeleteManyArticles({
                    filter: {},
                }),
            );
        });
    });
});
