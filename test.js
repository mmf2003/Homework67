import { describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

// Test environment.
process.env.NODE_ENV = "test";
process.env.SESSION_SECRET = "homework64-test-session-secret-123456789";
process.env.SESSION_MAX_AGE = "604800000";

const { default: app } = await import("./src/app.js");

// Public routes.
describe("Public Routes", () => {
    it("GET / returns a successful response or redirect", async () => {
        const response = await request(app).get("/");

        assert.ok([200, 301, 302, 303, 307, 308].includes(response.status));
    });

    it("GET /users returns HTML", async () => {
        const response = await request(app)
            .get("/users")
            .expect(200)
            .expect("Content-Type", /html/);

        assert.match(response.text, /Users/i);
    });

    it("GET /users/1 returns user details", async () => {
        await request(app)
            .get("/users/1")
            .expect(200)
            .expect("Content-Type", /html/);
    });

    it("GET /articles returns HTML", async () => {
        const response = await request(app)
            .get("/articles")
            .expect(200)
            .expect("Content-Type", /html/);

        assert.match(response.text, /Articles/i);
    });

    it("GET /articles/1 returns article details", async () => {
        await request(app)
            .get("/articles/1")
            .expect(200)
            .expect("Content-Type", /html/);
    });

    it("GET /auth/register returns registration page", async () => {
        const response = await request(app).get("/auth/register").expect(200);

        assert.match(response.text, /Register/i);
    });

    it("GET /auth/login returns login page", async () => {
        const response = await request(app).get("/auth/login").expect(200);

        assert.match(response.text, /Login/i);
    });
});

// Static files.
describe("Static Files", () => {
    it("GET /favicon.ico returns favicon", async () => {
        await request(app).get("/favicon.ico").expect(200);
    });

    it("GET /css/style.css returns CSS", async () => {
        await request(app)
            .get("/css/style.css")
            .expect(200)
            .expect("Content-Type", /css/);
    });

    it("GET /css/profile.css returns CSS", async () => {
        await request(app)
            .get("/css/profile.css")
            .expect(200)
            .expect("Content-Type", /css/);
    });

    it("GET /css/users.css returns CSS", async () => {
        await request(app)
            .get("/css/users.css")
            .expect(200)
            .expect("Content-Type", /css/);
    });

    it("GET /js/users.js returns JavaScript", async () => {
        await request(app)
            .get("/js/users.js")
            .expect(200)
            .expect("Content-Type", /javascript/);
    });
});

// Template rendering.
describe("PUG and EJS Templates", () => {
    it("Users page contains favicon", async () => {
        const response = await request(app).get("/users");

        assert.match(response.text, /favicon\.ico/);
    });

    it("Articles page contains favicon", async () => {
        const response = await request(app).get("/articles");

        assert.match(response.text, /favicon\.ico/);
    });

    it("Login page contains favicon", async () => {
        const response = await request(app).get("/auth/login");

        assert.match(response.text, /favicon\.ico/);
    });

    it("Register page contains favicon", async () => {
        const response = await request(app).get("/auth/register");

        assert.match(response.text, /favicon\.ico/);
    });

    it("Guest navigation contains Login and Register", async () => {
        const response = await request(app).get("/users");

        assert.match(response.text, /\/auth\/login/);
        assert.match(response.text, /\/auth\/register/);
    });

    it("Guest cannot see user management form", async () => {
        const response = await request(app).get("/users");

        assert.doesNotMatch(response.text, /id="user-form"/);
    });
});

// Theme cookies.
describe("Theme Cookies", () => {
    it("Default theme is light", async () => {
        const response = await request(app).get("/users");

        assert.match(response.text, /data-theme="light"/);
    });

    it("POST /theme saves dark theme cookie", async () => {
        const response = await request(app)
            .post("/theme")
            .type("form")
            .send({
                theme: "dark",
                redirectTo: "/users",
            })
            .expect(303);

        const cookies = response.headers["set-cookie"] || [];

        assert.ok(cookies.some((cookie) => cookie.startsWith("theme=dark")));
    });

    it("Dark theme persists between requests", async () => {
        const agent = request.agent(app);

        await agent
            .post("/theme")
            .type("form")
            .send({
                theme: "dark",
                redirectTo: "/users",
            })
            .expect(303);

        const response = await agent.get("/users").expect(200);

        assert.match(response.text, /data-theme="dark"/);
    });

    it("User can switch back to light theme", async () => {
        const agent = request.agent(app);

        await agent.post("/theme").type("form").send({
            theme: "dark",
            redirectTo: "/users",
        });

        await agent
            .post("/theme")
            .type("form")
            .send({
                theme: "light",
                redirectTo: "/users",
            })
            .expect(303);

        const response = await agent.get("/users").expect(200);

        assert.match(response.text, /data-theme="light"/);
    });
});

// Error handling.
describe("Error Handling", () => {
    it("Unknown route returns 404", async () => {
        await request(app).get("/unknown-route").expect(404);
    });

    it("Invalid user ID returns 400", async () => {
        await request(app).get("/users/abc").expect(400);
    });

    it("Negative user ID returns 400", async () => {
        await request(app).get("/users/-1").expect(400);
    });

    it("Nonexistent user returns 404", async () => {
        await request(app).get("/users/999999").expect(404);
    });

    it("Invalid article ID returns 400", async () => {
        await request(app).get("/articles/abc").expect(400);
    });

    it("Negative article ID returns 400", async () => {
        await request(app).get("/articles/-1").expect(400);
    });

    it("Nonexistent article returns 404", async () => {
        await request(app).get("/articles/999999").expect(404);
    });

    it("Removed session diagnostic route returns 404", async () => {
        await request(app).get("/session-test").expect(404);
    });

    it("Removed Passport diagnostic route returns 404", async () => {
        await request(app).get("/passport-test").expect(404);
    });
});
