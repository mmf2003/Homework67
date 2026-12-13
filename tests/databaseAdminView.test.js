import { describe, it } from "node:test";
import assert from "node:assert/strict";

import path from "node:path";
import ejs from "ejs";

const viewsDirectory = path.resolve("views/ejs");

const adminTemplate = path.join(viewsDirectory, "databaseAdmin.ejs");

const headerTemplate = path.join(viewsDirectory, "partials/databaseHeader.ejs");

const admin = {
    id: 1,
    name: "Administrator",
    role: "admin",
};

const user = {
    id: 2,
    name: "Regular User",
    role: "user",
};

function renderAdminPage(theme = "light") {
    return ejs.renderFile(adminTemplate, {
        theme,
        currentUser: admin,
        currentPath: "/database/admin",
    });
}

function renderHeader(currentUser = null) {
    return ejs.renderFile(headerTemplate, {
        theme: "light",
        currentUser,
        currentPath: "/database/articles",
    });
}

describe("MongoDB Admin Dashboard View", () => {
    it("should render administration page", async () => {
        const html = await renderAdminPage();

        assert.match(html, /MongoDB Administration/);
    });

    it("should render article management section", async () => {
        const html = await renderAdminPage();

        assert.match(html, /Article Management/);
    });

    it("should include admin stylesheet", async () => {
        const html = await renderAdminPage();

        assert.match(html, /\/css\/databaseAdmin\.css/);
    });

    it("should include admin JavaScript", async () => {
        const html = await renderAdminPage();

        assert.match(html, /\/js\/databaseAdmin\.js/);
    });

    it("should render create article button", async () => {
        const html = await renderAdminPage();

        assert.match(html, /id="createBtn"/);
    });

    it("should render bulk create button", async () => {
        const html = await renderAdminPage();

        assert.match(html, /id="bulkCreateBtn"/);
    });

    it("should render bulk update button", async () => {
        const html = await renderAdminPage();

        assert.match(html, /id="bulkUpdateBtn"/);
    });

    it("should render bulk delete button", async () => {
        const html = await renderAdminPage();

        assert.match(html, /id="bulkDeleteBtn"/);
    });

    it("should render article form", async () => {
        const html = await renderAdminPage();

        assert.match(html, /id="articleForm"/);
    });

    it("should render bulk operation form", async () => {
        const html = await renderAdminPage();

        assert.match(html, /id="bulkForm"/);
    });

    it("should render delete confirmation form", async () => {
        const html = await renderAdminPage();

        assert.match(html, /id="deleteForm"/);
        assert.match(html, /Confirm Deletion/);
    });

    it("should render article selection controls", async () => {
        const html = await renderAdminPage();

        assert.match(html, /id="selectAll"/);
        assert.match(html, /id="selectedCount"/);
    });

    it("should render search controls", async () => {
        const html = await renderAdminPage();

        assert.match(html, /id="searchForm"/);
        assert.match(html, /id="searchInput"/);
    });

    it("should render pagination controls", async () => {
        const html = await renderAdminPage();

        assert.match(html, /id="previousPageBtn"/);
        assert.match(html, /id="nextPageBtn"/);
        assert.match(html, /id="pageInfo"/);
    });

    it("should render notification container", async () => {
        const html = await renderAdminPage();

        assert.match(html, /id="notification"/);
    });

    it("should support light theme", async () => {
        const html = await renderAdminPage("light");

        assert.match(html, /data-theme="light"/);
    });

    it("should support dark theme", async () => {
        const html = await renderAdminPage("dark");

        assert.match(html, /data-theme="dark"/);
    });
});

describe("MongoDB Admin Navigation", () => {
    it("should display admin link for administrators", async () => {
        const html = await renderHeader(admin);

        assert.match(html, /href="\/database\/admin"/);
    });

    it("should hide admin link for regular users", async () => {
        const html = await renderHeader(user);

        assert.doesNotMatch(html, /href="\/database\/admin"/);
    });

    it("should hide admin link for unauthenticated users", async () => {
        const html = await renderHeader();

        assert.doesNotMatch(html, /href="\/database\/admin"/);
    });

    it("should display login link for guests", async () => {
        const html = await renderHeader();

        assert.match(html, /href="\/auth\/login"/);
    });

    it("should display logout form for administrators", async () => {
        const html = await renderHeader(admin);

        assert.match(html, /action="\/auth\/logout"/);
    });

    it("should display public MongoDB articles link", async () => {
        const html = await renderHeader();

        assert.match(html, /href="\/database\/articles"/);
    });
});
