import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { setTheme } from "../src/controllers/themeController.js";

// MOCK RESPONSE

function createResponse() {
    return {
        statusCode: 200,
        redirectPath: null,
        cookies: {},

        cookie(name, value, options) {
            this.cookies[name] = {
                value,
                options,
            };

            return this;
        },

        status(code) {
            this.statusCode = code;

            return this;
        },

        redirect(statusOrPath, path) {
            if (typeof statusOrPath === "number") {
                this.statusCode = statusOrPath;
                this.redirectPath = path;
            } else {
                this.statusCode = 302;
                this.redirectPath = statusOrPath;
            }

            return this;
        },
    };
}

// HELPER

function changeTheme(theme, redirectTo) {
    const req = {
        body: {
            theme,
            redirectTo,
        },
    };

    const res = createResponse();

    setTheme(req, res);

    return res;
}

// THEME TESTS

describe("Database Theme Controller", () => {
    it("should set dark theme", () => {
        const res = changeTheme("dark", "/database/articles");

        assert.equal(res.cookies.theme.value, "dark");

        assert.equal(res.statusCode, 303);
    });

    it("should set light theme", () => {
        const res = changeTheme("light", "/database/articles");

        assert.equal(res.cookies.theme.value, "light");

        assert.equal(res.statusCode, 303);
    });

    it("should redirect back to database articles", () => {
        const res = changeTheme("dark", "/database/articles");

        assert.equal(res.statusCode, 303);

        assert.equal(res.redirectPath, "/database/articles");
    });

    it("should redirect back to article details", () => {
        const res = changeTheme("dark", "/database/articles/1");

        assert.equal(res.redirectPath, "/database/articles/1");
    });

    it("should redirect back to analytics dashboard", () => {
        const res = changeTheme("dark", "/database/analytics");

        assert.equal(res.statusCode, 303);

        assert.equal(res.redirectPath, "/database/analytics");
    });

    it("should redirect back to admin dashboard", () => {
        const res = changeTheme("dark", "/database/admin");

        assert.equal(res.statusCode, 303);

        assert.equal(res.redirectPath, "/database/admin");
    });

    it("should redirect back to benchmark dashboard", () => {
        const res = changeTheme("dark", "/database/benchmark");

        assert.equal(res.statusCode, 303);

        assert.equal(res.redirectPath, "/database/benchmark");
    });

    it("should switch benchmark dashboard to light theme", () => {
        const res = changeTheme("light", "/database/benchmark");

        assert.equal(res.cookies.theme.value, "light");

        assert.equal(res.redirectPath, "/database/benchmark");
    });
});

// LEGACY ROUTES

describe("Theme Controller Legacy Routes", () => {
    const allowedRoutes = [
        "/users",
        "/users/1",
        "/articles",
        "/articles/1",
        "/auth/login",
        "/auth/register",
        "/auth/profile",
    ];

    for (const route of allowedRoutes) {
        it(`should redirect back to ${route}`, () => {
            const res = changeTheme("dark", route);

            assert.equal(res.statusCode, 303);

            assert.equal(res.redirectPath, route);
        });
    }
});

// QUERY PARAMETERS

describe("Theme Controller Query Parameters", () => {
    it("should preserve article search parameters", () => {
        const route = "/database/articles?search=MongoDB";

        const res = changeTheme("dark", route);

        assert.equal(res.redirectPath, route);
    });

    it("should preserve pagination parameters", () => {
        const route = "/database/articles?page=2&limit=6";

        const res = changeTheme("dark", route);

        assert.equal(res.redirectPath, route);
    });

    it("should preserve analytics filters", () => {
        const route = "/database/analytics?category=Backend";

        const res = changeTheme("dark", route);

        assert.equal(res.redirectPath, route);
    });

    it("should preserve multiple analytics filters", () => {
        const route = "/database/analytics?category=Backend&author=Alex";

        const res = changeTheme("light", route);

        assert.equal(res.redirectPath, route);
    });
});

// REDIRECT SECURITY

describe("Theme Controller Redirect Security", () => {
    const invalidRoutes = [
        "https://example.com",
        "http://example.com",
        "//example.com",
        "javascript:alert(1)",
        "/unknown",
        "/database/unknown",
        "/database/api/benchmark",
        "/database/api/articles",
        "/database/api/analytics/summary",
        "",
        undefined,
        null,
    ];

    for (const route of invalidRoutes) {
        it(`should reject redirect to ${String(route)}`, () => {
            const res = changeTheme("dark", route);

            assert.equal(res.statusCode, 303);

            assert.equal(res.redirectPath, "/users");
        });
    }
});
