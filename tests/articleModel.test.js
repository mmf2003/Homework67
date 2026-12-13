import { describe, it } from "node:test";
import assert from "node:assert/strict";

import Article from "../src/models/Article.js";

// Valid article fixture.
const validArticle = {
    id: 1,
    title: "Getting Started with Node.js",
    description: "Learn the fundamentals of Node.js.",
    content: "Node.js allows developers to build server-side applications.",
    author: "Alex Johnson",
    category: "Backend",
};

describe("Article Model", () => {
    it("Creates a valid article", async () => {
        const article = new Article(validArticle);

        await article.validate();

        assert.equal(article.id, validArticle.id);
        assert.equal(article.title, validArticle.title);
        assert.equal(article.author, validArticle.author);
        assert.equal(article.category, validArticle.category);
    });

    it("Uses the articles collection", () => {
        assert.equal(Article.collection.name, "articles");
    });

    it("Uses the Article model name", () => {
        assert.equal(Article.modelName, "Article");
    });

    it("Automatically generates a MongoDB ObjectId", () => {
        const article = new Article(validArticle);

        assert.ok(article._id);
    });

    it("Enables automatic timestamps", () => {
        assert.equal(Article.schema.options.timestamps, true);
    });

    it("Disables the version key", () => {
        assert.equal(Article.schema.options.versionKey, false);
    });
});

describe("Article Required Fields", () => {
    const requiredFields = [
        "id",
        "title",
        "description",
        "content",
        "author",
        "category",
    ];

    for (const field of requiredFields) {
        it(`Rejects an article without ${field}`, async () => {
            const data = { ...validArticle };

            delete data[field];

            const article = new Article(data);

            await assert.rejects(article.validate(), (error) => {
                assert.equal(error.name, "ValidationError");
                assert.ok(error.errors[field]);

                return true;
            });
        });
    }
});

describe("Article ID Validation", () => {
    it("Rejects a negative ID", async () => {
        const article = new Article({
            ...validArticle,
            id: -1,
        });

        await assert.rejects(article.validate());
    });

    it("Rejects a zero ID", async () => {
        const article = new Article({
            ...validArticle,
            id: 0,
        });

        await assert.rejects(article.validate());
    });

    it("Rejects a fractional ID", async () => {
        const article = new Article({
            ...validArticle,
            id: 1.5,
        });

        await assert.rejects(article.validate());
    });

    it("Rejects a non-numeric ID", async () => {
        const article = new Article({
            ...validArticle,
            id: "invalid",
        });

        await assert.rejects(article.validate());
    });
});

describe("Article String Validation", () => {
    const fieldLimits = [
        { field: "title", min: 3, max: 200 },
        { field: "description", min: 5, max: 500 },
        { field: "content", min: 10, max: 20000 },
        { field: "author", min: 2, max: 100 },
        { field: "category", min: 2, max: 100 },
    ];

    for (const { field, min, max } of fieldLimits) {
        it(`Rejects ${field} below minimum length`, async () => {
            const article = new Article({
                ...validArticle,
                [field]: "a".repeat(min - 1),
            });

            await assert.rejects(article.validate());
        });

        it(`Rejects ${field} above maximum length`, async () => {
            const article = new Article({
                ...validArticle,
                [field]: "a".repeat(max + 1),
            });

            await assert.rejects(article.validate());
        });

        it(`Accepts ${field} at minimum length`, async () => {
            const article = new Article({
                ...validArticle,
                [field]: "a".repeat(min),
            });

            await article.validate();
        });

        it(`Accepts ${field} at maximum length`, async () => {
            const article = new Article({
                ...validArticle,
                [field]: "a".repeat(max),
            });

            await article.validate();
        });

        it(`Trims whitespace from ${field}`, async () => {
            const article = new Article({
                ...validArticle,
                [field]: `  ${validArticle[field]}  `,
            });

            await article.validate();

            assert.equal(article[field], validArticle[field]);
        });

        it(`Rejects whitespace-only ${field}`, async () => {
            const article = new Article({
                ...validArticle,
                [field]: "   ",
            });

            await assert.rejects(article.validate());
        });
    }
});

describe("Article Indexes", () => {
    const indexes = Article.schema.indexes();

    it("Defines a unique index for article ID", () => {
        assert.ok(
            indexes.some(
                ([fields, options]) =>
                    fields.id === 1 && options.unique === true,
            ),
        );
    });

    it("Defines a category index", () => {
        assert.ok(indexes.some(([fields]) => fields.category === 1));
    });

    it("Defines an author index", () => {
        assert.ok(indexes.some(([fields]) => fields.author === 1));
    });

    it("Defines a creation date index", () => {
        assert.ok(indexes.some(([fields]) => fields.createdAt === -1));
    });

    it("Defines a text search index", () => {
        assert.ok(
            indexes.some(
                ([fields]) =>
                    fields.title === "text" &&
                    fields.description === "text" &&
                    fields.content === "text",
            ),
        );
    });
});
