import { describe, it, before, after, afterEach, mock } from "node:test";

import assert from "node:assert/strict";
import express from "express";

import Article from "../src/models/Article.js";

import databaseRoutes from "../src/routes/databaseRoutes.js";

const article = {
    id: 1,
    title: "Getting Started with Node.js",
    author: "Alex Johnson",
    category: "Backend",
};

let server;
let baseUrl;

function createQuery(result) {
    const query = {
        sort: () => query,
        skip: () => query,
        limit: () => query,
        lean: () => query,
        exec: async () => result,
    };

    return query;
}

function mockList() {
    mock.method(Article, "find", () => createQuery([article]));

    mock.method(Article, "countDocuments", () => createQuery(1));

    mock.method(Article, "distinct", (field) => createQuery([article[field]]));
}

before(async () => {
    const app = express();

    // Mock template rendering to isolate routing.
    app.use((req, res, next) => {
        res.render = (view, data) => {
            return res.json({
                view,
                data,
            });
        };

        next();
    });

    app.use("/database", databaseRoutes);

    await new Promise((resolve, reject) => {
        server = app.listen(0, "127.0.0.1", resolve);
        server.once("error", reject);
    });

    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

afterEach(() => {
    mock.restoreAll();
});

after(async () => {
    if (server) {
        await new Promise((resolve, reject) => {
            server.close((error) => {
                if (error) {
                    reject(error);
                } else {
                    resolve();
                }
            });
        });
    }
});

describe("Database Routes", () => {
    it("should redirect database root to articles", async () => {
        const response = await fetch(`${baseUrl}/database`, {
            redirect: "manual",
        });

        assert.equal(response.status, 302);

        assert.equal(response.headers.get("location"), "/database/articles");
    });

    it("should route article list to HTML controller", async () => {
        mockList();

        const response = await fetch(`${baseUrl}/database/articles`);

        const body = await response.json();

        assert.equal(response.status, 200);
        assert.equal(body.view, "ejs/database.ejs");
    });

    it("should route article details to HTML controller", async () => {
        mock.method(Article, "findOne", () => createQuery(article));

        const response = await fetch(`${baseUrl}/database/articles/1`);

        const body = await response.json();

        assert.equal(response.status, 200);
        assert.equal(body.view, "ejs/databaseArticle.ejs");
    });

    it("should return JSON articles through API route", async () => {
        mockList();

        const response = await fetch(`${baseUrl}/database/api/articles`);

        const body = await response.json();

        assert.equal(response.status, 200);
        assert.equal(body.success, true);
        assert.equal(body.count, 1);
    });

    it("should return JSON article by ID", async () => {
        mock.method(Article, "findOne", () => createQuery(article));

        const response = await fetch(`${baseUrl}/database/api/articles/1`);

        const body = await response.json();

        assert.equal(response.status, 200);
        assert.equal(body.article.id, 1);
    });

    it("should return 400 for an invalid article ID", async () => {
        const response = await fetch(`${baseUrl}/database/api/articles/abc`);

        const body = await response.json();

        assert.equal(response.status, 400);
        assert.equal(body.success, false);
    });

    it("should return 404 for a missing article", async () => {
        mock.method(Article, "findOne", () => createQuery(null));

        const response = await fetch(`${baseUrl}/database/api/articles/999`);

        assert.equal(response.status, 404);
    });

    it("should return 404 for an unknown route", async () => {
        const response = await fetch(`${baseUrl}/database/unknown`);

        assert.equal(response.status, 404);
    });

    it("should pass query parameters to the controller", async () => {
        mockList();

        const response = await fetch(
            `${baseUrl}/database/api/articles?limit=2&sort=id_desc`,
        );

        const body = await response.json();

        assert.equal(response.status, 200);
        assert.equal(body.filters.limit, 2);
        assert.equal(body.filters.sort, "id_desc");
    });
});
