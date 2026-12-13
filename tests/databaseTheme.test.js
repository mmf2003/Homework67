import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { setTheme } from "../src/controllers/themeController.js";

import { themeMiddleware } from "../src/middleware/themeMiddleware.js";

function createResponse() {
    return {
        statusCode: 200,
        redirectPath: null,
        body: null,
        locals: {},

        cookie() {
            return this;
        },

        status(code) {
            this.statusCode = code;
            return this;
        },

        send(body) {
            this.body = body;
            return this;
        },

        redirect(code, path) {
            this.statusCode = code;
            this.redirectPath = path;
            return this;
        },
    };
}

describe("MongoDB Theme Support", () => {
    it("should redirect back to database articles", () => {
        const res = createResponse();

        setTheme(
            {
                body: {
                    theme: "dark",
                    redirectTo: "/database/articles",
                },
            },
            res,
        );

        assert.equal(res.statusCode, 303);

        assert.equal(res.redirectPath, "/database/articles");
    });

    it("should redirect back to article details", () => {
        const res = createResponse();

        setTheme(
            {
                body: {
                    theme: "light",
                    redirectTo: "/database/articles/1",
                },
            },
            res,
        );

        assert.equal(res.redirectPath, "/database/articles/1");
    });

    it("should preserve search and pagination parameters", () => {
        const res = createResponse();

        const path = "/database/articles?search=Node.js&limit=2&page=1";

        setTheme(
            {
                body: {
                    theme: "dark",
                    redirectTo: path,
                },
            },
            res,
        );

        assert.equal(res.redirectPath, path);
    });

    for (const path of [
        "https://example.com",
        "//example.com",
        "/\\example.com",
        "/unknown",
    ]) {
        it(`should reject unsafe redirect: ${path}`, () => {
            const res = createResponse();

            setTheme(
                {
                    body: {
                        theme: "dark",
                        redirectTo: path,
                    },
                },
                res,
            );

            assert.equal(res.redirectPath, "/users");
        });
    }

    it("should reject invalid theme", () => {
        const res = createResponse();

        setTheme(
            {
                body: {
                    theme: "invalid",
                },
            },
            res,
        );

        assert.equal(res.statusCode, 400);
    });

    it("should preserve original URL in middleware", () => {
        const res = createResponse();

        const originalUrl = "/database/articles?limit=2&page=2";

        let nextCalled = false;

        themeMiddleware(
            {
                cookies: {
                    theme: "dark",
                },
                originalUrl,
            },
            res,
            () => {
                nextCalled = true;
            },
        );

        assert.equal(res.locals.theme, "dark");
        assert.equal(res.locals.currentPath, originalUrl);
        assert.equal(nextCalled, true);
    });

    it("should redirect back to analytics dashboard", () => {
        const res = createResponse();

        setTheme(
            {
                body: {
                    theme: "dark",
                    redirectTo: "/database/analytics",
                },
            },
            res,
        );

        assert.equal(res.statusCode, 303);

        assert.equal(res.redirectPath, "/database/analytics");
    });

    it("should preserve analytics filters", () => {
        const res = createResponse();

        const path = "/database/analytics?category=Backend&limit=10";

        setTheme(
            {
                body: {
                    theme: "light",
                    redirectTo: path,
                },
            },
            res,
        );

        assert.equal(res.statusCode, 303);
        assert.equal(res.redirectPath, path);
    });

    it("should redirect back to database admin", () => {
        const res = createResponse();

        setTheme(
            {
                body: {
                    theme: "dark",
                    redirectTo: "/database/admin",
                },
            },
            res,
        );

        assert.equal(res.statusCode, 303);

        assert.equal(res.redirectPath, "/database/admin");
    });
});
