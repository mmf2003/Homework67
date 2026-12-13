import { describe, it } from "node:test";
import assert from "node:assert/strict";

import express from "express";
import request from "supertest";

import databaseRoutes from "../src/routes/databaseRoutes.js";

function createTestApp(user = null) {
    const app = express();

    app.use(express.json());

    app.use((req, res, next) => {
        req.user = user;

        req.isAuthenticated = () => Boolean(user);

        res.render = (view, data = {}) => {
            return res.json({
                view,
                ...data,
            });
        };

        next();
    });

    app.use("/database", databaseRoutes);

    return app;
}

const admin = {
    id: 1,
    name: "Administrator",
    email: "admin@example.com",
    role: "admin",
};

const user = {
    id: 2,
    name: "Regular User",
    email: "user@example.com",
    role: "user",
};

describe("MongoDB Admin Dashboard", () => {
    it("should redirect unauthenticated users to login", async () => {
        const response = await request(createTestApp()).get("/database/admin");

        assert.equal(response.status, 302);

        assert.equal(response.headers.location, "/auth/login");
    });

    it("should deny access to regular users", async () => {
        const response = await request(createTestApp(user)).get(
            "/database/admin",
        );

        assert.equal(response.status, 403);

        assert.equal(response.body.view, "ejs/databaseError.ejs");
    });

    it("should allow administrators to access dashboard", async () => {
        const response = await request(createTestApp(admin)).get(
            "/database/admin",
        );

        assert.equal(response.status, 200);

        assert.equal(response.body.view, "ejs/databaseAdmin.ejs");
    });

    it("should redirect database root to articles", async () => {
        const response = await request(createTestApp()).get("/database");

        assert.equal(response.status, 302);

        assert.equal(response.headers.location, "/database/articles");
    });
});

describe("MongoDB CRUD Route Protection", () => {
    const routes = [
        {
            name: "insertOne",
            method: "post",
            path: "/database/api/articles",
        },
        {
            name: "insertMany",
            method: "post",
            path: "/database/api/articles/bulk",
        },
        {
            name: "updateOne",
            method: "patch",
            path: "/database/api/articles/1",
        },
        {
            name: "updateMany",
            method: "patch",
            path: "/database/api/articles/bulk",
        },
        {
            name: "replaceOne",
            method: "put",
            path: "/database/api/articles/1",
        },
        {
            name: "deleteOne",
            method: "delete",
            path: "/database/api/articles/1",
        },
        {
            name: "deleteMany",
            method: "delete",
            path: "/database/api/articles/bulk",
        },
    ];

    for (const route of routes) {
        it(`should require authentication for ${route.name}`, async () => {
            const response = await request(createTestApp())
                [route.method](route.path)
                .send({});

            assert.equal(response.status, 401);
            assert.equal(response.body.success, false);
        });

        it(`should require admin role for ${route.name}`, async () => {
            const response = await request(createTestApp(user))
                [route.method](route.path)
                .send({});

            assert.equal(response.status, 403);
            assert.equal(response.body.success, false);
        });
    }
});
