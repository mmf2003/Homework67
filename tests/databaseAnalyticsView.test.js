import { describe, it } from "node:test";

import assert from "node:assert/strict";

import path from "node:path";

import ejs from "ejs";

import express from "express";

import request from "supertest";

import databaseRoutes from "../src/routes/databaseRoutes.js";

const viewPath = path.resolve("views/ejs/databaseAnalytics.ejs");

async function renderView(options = {}) {
    return ejs.renderFile(viewPath, {
        theme: "light",
        currentPath: "/database/analytics",
        currentUser: null,
        ...options,
    });
}

function createTestApp() {
    const app = express();

    app.set("views", path.resolve("views"));

    app.use((req, res, next) => {
        res.locals.theme = "light";

        res.locals.currentPath = req.originalUrl;

        res.locals.currentUser = null;

        next();
    });

    app.use("/database", databaseRoutes);

    return app;
}

// VIEW TESTS

describe("MongoDB Analytics View", () => {
    it("should render analytics dashboard", async () => {
        const html = await renderView();

        assert.match(html, /MongoDB Analytics/);
    });

    it("should support light theme", async () => {
        const html = await renderView();

        assert.match(html, /data-theme="light"/);
    });

    it("should support dark theme", async () => {
        const html = await renderView({
            theme: "dark",
        });

        assert.match(html, /data-theme="dark"/);
    });

    it("should include analytics stylesheet", async () => {
        const html = await renderView();

        assert.match(html, /\/css\/databaseAnalytics\.css/);
    });

    it("should include analytics script", async () => {
        const html = await renderView();

        assert.match(html, /\/js\/databaseAnalytics\.js/);
    });

    it("should render analytics filter form", async () => {
        const html = await renderView();

        assert.match(html, /id="analyticsFilters"/);
    });

    for (const field of ["search", "category", "author", "limit"]) {
        it(`should render ${field} filter`, async () => {
            const html = await renderView();

            assert.ok(html.includes(`name="${field}"`));
        });
    }

    for (const id of [
        "totalArticles",
        "uniqueAuthors",
        "uniqueCategories",
        "averageContentLength",
        "totalContentLength",
        "averageArticlesPerAuthor",
        "minContentLength",
        "maxContentLength",
        "averageTitleLength",
        "averageDescriptionLength",
    ]) {
        it(`should render ${id} metric`, async () => {
            const html = await renderView();

            assert.ok(html.includes(`id="${id}"`));
        });
    }

    for (const id of [
        "categoriesChart",
        "authorsChart",
        "categoriesTable",
        "authorsTable",
        "analyticsStatus",
        "analyticsError",
        "refreshAnalytics",
    ]) {
        it(`should render ${id}`, async () => {
            const html = await renderView();

            assert.ok(html.includes(`id="${id}"`));
        });
    }

    it("should render CSV export link", async () => {
        const html = await renderView();

        assert.match(html, /\/database\/api\/cursor\/export\/csv/);
    });

    it("should render JSON export link", async () => {
        const html = await renderView();

        assert.match(html, /\/database\/api\/cursor\/export\/json/);
    });

    it("should render analytics API link", async () => {
        const html = await renderView();

        assert.match(html, /\/database\/api\/analytics\/dashboard/);
    });

    it("should highlight analytics navigation", async () => {
        const html = await renderView();

        assert.match(html, /href="\/database\/analytics"\s+class="active"/);
    });

    it("should highlight analytics with query parameters", async () => {
        const html = await renderView({
            currentPath: "/database/analytics?category=Backend",
        });

        assert.match(html, /href="\/database\/analytics"\s+class="active"/);
    });

    it("should render admin navigation for administrators", async () => {
        const html = await renderView({
            currentUser: {
                name: "Administrator",
                role: "admin",
            },
        });

        assert.match(html, /href="\/database\/admin"/);
    });

    it("should hide admin navigation for regular users", async () => {
        const html = await renderView({
            currentUser: {
                name: "Regular User",
                role: "user",
            },
        });

        assert.doesNotMatch(html, /href="\/database\/admin"/);
    });
});

// HTTP ROUTE TESTS

describe("MongoDB Analytics Page Route", () => {
    it("should return analytics page", async () => {
        const response = await request(createTestApp()).get(
            "/database/analytics",
        );

        assert.equal(response.status, 200);

        assert.match(response.text, /MongoDB Analytics/);
    });

    it("should return HTML content type", async () => {
        const response = await request(createTestApp()).get(
            "/database/analytics",
        );

        assert.match(response.headers["content-type"], /text\/html/);
    });

    it("should allow public access", async () => {
        const response = await request(createTestApp()).get(
            "/database/analytics",
        );

        assert.equal(response.status, 200);

        assert.match(response.text, /href="\/auth\/login"/);
    });

    it("should support query parameters", async () => {
        const response = await request(createTestApp()).get(
            "/database/analytics?category=Backend",
        );

        assert.equal(response.status, 200);
    });
});
