import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import request from "supertest";

// Test environment.
process.env.NODE_ENV = "test";
process.env.SESSION_SECRET = "homework64-test-session-secret-123456789";
process.env.SESSION_MAX_AGE = "604800000";

process.env.ADMIN_NAME = "Test Administrator";
process.env.ADMIN_EMAIL = "test-admin@example.com";
process.env.ADMIN_PASSWORD = "AdminTest123456";

const { default: app } = await import("../src/app.js");

const { seedAdmin } = await import("../src/config/seedAdmin.js");

// Test data.
const PASSWORD = "TestPassword123";

function createRegistrationData(overrides = {}) {
    return {
        name: "Test User",
        email: `user-${randomUUID()}@example.com`,
        password: PASSWORD,
        confirmPassword: PASSWORD,
        ...overrides,
    };
}

// Register and authenticate a test user.
async function registerUser(agent, overrides = {}) {
    const data = createRegistrationData(overrides);

    await agent
        .post("/auth/register")
        .type("form")
        .send(data)
        .expect(303)
        .expect("Location", "/auth/profile");

    return data;
}

// Authenticate an administrator.
async function loginAdmin() {
    const agent = request.agent(app);

    await agent
        .post("/auth/login")
        .type("form")
        .send({
            email: process.env.ADMIN_EMAIL,
            password: process.env.ADMIN_PASSWORD,
        })
        .expect(303)
        .expect("Location", "/auth/profile");

    return agent;
}

// Create test administrator.
before(async () => {
    await seedAdmin();
});

// Registration.
describe("Passport Registration", () => {
    it("Registers a new user", async () => {
        const agent = request.agent(app);

        await registerUser(agent);
    });

    it("Automatically authenticates registered user", async () => {
        const agent = request.agent(app);

        const data = await registerUser(agent);

        const response = await agent.get("/auth/me").expect(200);

        assert.equal(response.body.user.email, data.email);
        assert.equal(response.body.user.role, "user");
    });

    it("Rejects missing registration fields", async () => {
        await request(app).post("/auth/register").send({}).expect(400);
    });

    it("Rejects invalid email", async () => {
        await request(app)
            .post("/auth/register")
            .send(
                createRegistrationData({
                    email: "invalid-email",
                }),
            )
            .expect(400);
    });

    it("Rejects short name", async () => {
        await request(app)
            .post("/auth/register")
            .send(
                createRegistrationData({
                    name: "A",
                }),
            )
            .expect(400);
    });

    it("Rejects short password", async () => {
        await request(app)
            .post("/auth/register")
            .send(
                createRegistrationData({
                    password: "123",
                    confirmPassword: "123",
                }),
            )
            .expect(400);
    });

    it("Rejects mismatched passwords", async () => {
        await request(app)
            .post("/auth/register")
            .send(
                createRegistrationData({
                    confirmPassword: "DifferentPassword123",
                }),
            )
            .expect(400);
    });

    it("Rejects password longer than 72 bytes", async () => {
        const password = "a".repeat(73);

        await request(app)
            .post("/auth/register")
            .send(
                createRegistrationData({
                    password,
                    confirmPassword: password,
                }),
            )
            .expect(400);
    });

    it("Rejects duplicate email", async () => {
        const agent = request.agent(app);

        const data = await registerUser(agent);

        await request(app).post("/auth/register").send(data).expect(409);
    });

    it("Normalizes email address", async () => {
        const agent = request.agent(app);

        const email = `USER-${randomUUID()}@EXAMPLE.COM`;

        await registerUser(agent, { email });

        const response = await agent.get("/auth/me").expect(200);

        assert.equal(response.body.user.email, email.toLowerCase());
    });

    it("Trims user name", async () => {
        const agent = request.agent(app);

        await registerUser(agent, {
            name: "  Test User  ",
        });

        const response = await agent.get("/auth/me").expect(200);

        assert.equal(response.body.user.name, "Test User");
    });

    it("Prevents administrator role injection", async () => {
        const agent = request.agent(app);

        await registerUser(agent, {
            role: "admin",
        });

        const response = await agent.get("/auth/me").expect(200);

        assert.equal(response.body.user.role, "user");
    });

    it("Does not expose password or password hash", async () => {
        const agent = request.agent(app);

        await registerUser(agent);

        const response = await agent.get("/auth/me").expect(200);

        assert.equal(response.body.user.password, undefined);
        assert.equal(response.body.user.passwordHash, undefined);
    });
});

// Login.
describe("Passport Local Strategy", () => {
    it("Authenticates valid credentials", async () => {
        const data = await registerUser(request.agent(app));

        await request(app)
            .post("/auth/login")
            .send({
                email: data.email,
                password: data.password,
            })
            .expect(303)
            .expect("Location", "/auth/profile");
    });

    it("Rejects incorrect password", async () => {
        const data = await registerUser(request.agent(app));

        await request(app)
            .post("/auth/login")
            .send({
                email: data.email,
                password: "WrongPassword123",
            })
            .expect(401);
    });

    it("Rejects unknown email", async () => {
        await request(app)
            .post("/auth/login")
            .send({
                email: "unknown@example.com",
                password: PASSWORD,
            })
            .expect(401);
    });

    it("Rejects missing credentials", async () => {
        await request(app).post("/auth/login").send({}).expect(400);
    });

    it("Rejects empty password", async () => {
        await request(app)
            .post("/auth/login")
            .send({
                email: "user@example.com",
                password: "",
            })
            .expect(400);
    });

    it("Accepts uppercase email during login", async () => {
        const data = await registerUser(request.agent(app));

        await request(app)
            .post("/auth/login")
            .send({
                email: data.email.toUpperCase(),
                password: data.password,
            })
            .expect(303);
    });

    it("Failed login does not authenticate user", async () => {
        const agent = request.agent(app);

        await agent
            .post("/auth/login")
            .send({
                email: "unknown@example.com",
                password: PASSWORD,
            })
            .expect(401);

        await agent.get("/protected").expect(401);
    });

    it("Authenticates administrator", async () => {
        const agent = await loginAdmin();

        const response = await agent.get("/auth/me").expect(200);

        assert.equal(response.body.user.role, "admin");
    });
});

// Sessions and cookies.
describe("Express Session and Cookies", () => {
    it("Registration creates sessionId cookie", async () => {
        const response = await request(app)
            .post("/auth/register")
            .send(createRegistrationData())
            .expect(303);

        const cookies = response.headers["set-cookie"] || [];

        assert.ok(cookies.some((cookie) => cookie.startsWith("sessionId=")));
    });

    it("Session cookie is HttpOnly", async () => {
        const response = await request(app)
            .post("/auth/register")
            .send(createRegistrationData())
            .expect(303);

        const cookie = response.headers["set-cookie"].find((item) =>
            item.startsWith("sessionId="),
        );

        assert.match(cookie, /HttpOnly/i);
    });

    it("Session cookie uses SameSite=Lax", async () => {
        const response = await request(app)
            .post("/auth/register")
            .send(createRegistrationData())
            .expect(303);

        const cookie = response.headers["set-cookie"].find((item) =>
            item.startsWith("sessionId="),
        );

        assert.match(cookie, /SameSite=Lax/i);
    });

    it("Session cookie uses root path", async () => {
        const response = await request(app)
            .post("/auth/register")
            .send(createRegistrationData())
            .expect(303);

        const cookie = response.headers["set-cookie"].find((item) =>
            item.startsWith("sessionId="),
        );

        assert.match(cookie, /Path=\//i);
    });

    it("Session cookie has expiration date", async () => {
        const response = await request(app)
            .post("/auth/register")
            .send(createRegistrationData())
            .expect(303);

        const cookie = response.headers["set-cookie"].find((item) =>
            item.startsWith("sessionId="),
        );

        assert.match(cookie, /Expires=/i);
    });

    it("Does not issue legacy JWT cookie", async () => {
        const response = await request(app)
            .post("/auth/register")
            .send(createRegistrationData())
            .expect(303);

        const cookies = response.headers["set-cookie"] || [];

        assert.ok(
            cookies.every((cookie) => !cookie.startsWith("accessToken=")),
        );
    });

    it("Restores authentication across requests", async () => {
        const agent = request.agent(app);

        await registerUser(agent);

        await agent.get("/protected").expect(200);
        await agent.get("/protected").expect(200);
        await agent.get("/auth/me").expect(200);
    });

    it("Independent clients do not share sessions", async () => {
        const agent = request.agent(app);

        await registerUser(agent);

        await agent.get("/protected").expect(200);

        await request(app).get("/protected").expect(401);
    });

    it("Rejects invalid session cookie", async () => {
        await request(app)
            .get("/protected")
            .set("Cookie", "sessionId=invalid-session")
            .expect(401);
    });

    it("Rejects modified signed session cookie", async () => {
        const response = await request(app)
            .post("/auth/register")
            .send(createRegistrationData())
            .expect(303);

        const cookie = response.headers["set-cookie"]
            .find((item) => item.startsWith("sessionId="))
            .split(";")[0];

        await request(app)
            .get("/protected")
            .set("Cookie", `${cookie}tampered`)
            .expect(401);
    });
});

// Protected routes.
describe("Protected Routes", () => {
    it("Guest cannot access protected resource", async () => {
        await request(app).get("/protected").expect(401);
    });

    it("Authenticated user can access protected resource", async () => {
        const agent = request.agent(app);

        await registerUser(agent);

        const response = await agent.get("/protected").expect(200);

        assert.equal(response.body.success, true);
        assert.equal(response.body.authenticated, true);
    });

    it("Protected route returns authenticated user", async () => {
        const agent = request.agent(app);

        const data = await registerUser(agent);

        const response = await agent.get("/protected").expect(200);

        assert.equal(response.body.user.email, data.email);
        assert.equal(response.body.user.role, "user");
    });

    it("Protected route does not expose password hash", async () => {
        const agent = request.agent(app);

        await registerUser(agent);

        const response = await agent.get("/protected").expect(200);

        assert.equal(response.body.user.passwordHash, undefined);
        assert.equal(response.body.user.password, undefined);
    });

    it("Administrator can access protected resource", async () => {
        const agent = await loginAdmin();

        const response = await agent.get("/protected").expect(200);

        assert.equal(response.body.user.role, "admin");
    });

    it("Guest cannot access /auth/me", async () => {
        await request(app).get("/auth/me").expect(401);
    });

    it("Guest profile request redirects to login", async () => {
        await request(app)
            .get("/auth/profile")
            .expect(303)
            .expect("Location", "/auth/login");
    });

    it("Authenticated user can open profile", async () => {
        const agent = request.agent(app);

        await registerUser(agent);

        const response = await agent.get("/auth/profile").expect(200);

        assert.match(response.text, /My Profile/);
        assert.match(response.text, /Passport\.js/);
    });

    it("Authenticated user cannot reopen registration page", async () => {
        const agent = request.agent(app);

        await registerUser(agent);

        await agent
            .get("/auth/register")
            .expect(303)
            .expect("Location", "/auth/profile");
    });

    it("Authenticated user cannot reopen login page", async () => {
        const agent = request.agent(app);

        await registerUser(agent);

        await agent
            .get("/auth/login")
            .expect(303)
            .expect("Location", "/auth/profile");
    });
});

// Role-based access control.
describe("Role-Based Access Control", () => {
    it("Guest cannot access admin resource", async () => {
        await request(app).get("/auth/admin").expect(401);
    });

    it("Regular user cannot access admin resource", async () => {
        const agent = request.agent(app);

        await registerUser(agent);

        await agent.get("/auth/admin").expect(403);
    });

    it("Administrator can access admin resource", async () => {
        const agent = await loginAdmin();

        const response = await agent.get("/auth/admin").expect(200);

        assert.equal(response.body.message, "Admin access granted.");
    });

    for (const resource of ["users", "articles"]) {
        for (const method of ["post", "put", "delete"]) {
            const url = method === "post" ? `/${resource}` : `/${resource}/1`;

            it(`Guest cannot ${method.toUpperCase()} ${url}`, async () => {
                await request(app)[method](url).expect(401);
            });

            it(`Regular user cannot ${method.toUpperCase()} ${url}`, async () => {
                const agent = request.agent(app);

                await registerUser(agent);

                await agent[method](url).expect(403);
            });
        }
    }

    it("Administrator sees user management interface", async () => {
        const agent = await loginAdmin();

        const response = await agent.get("/users").expect(200);

        assert.match(response.text, /User Management/);
        assert.match(response.text, /id="user-form"/);
    });

    it("Regular user cannot see management interface", async () => {
        const agent = request.agent(app);

        await registerUser(agent);

        const response = await agent.get("/users").expect(200);

        assert.doesNotMatch(response.text, /id="user-form"/);
    });

    it("Authenticated navigation contains Protected link", async () => {
        const agent = request.agent(app);

        await registerUser(agent);

        const response = await agent.get("/users").expect(200);

        assert.match(response.text, /href="\/protected"/);
    });
});

// Users CRUD.
describe("Users CRUD", () => {
    function createUserData(overrides = {}) {
        return {
            name: "CRUD Test User",
            email: `crud-${randomUUID()}@example.com`,
            role: "User",
            ...overrides,
        };
    }

    it("Administrator can create a user", async () => {
        const agent = await loginAdmin();

        const data = createUserData();

        const response = await agent.post("/users").send(data).expect(201);

        assert.equal(response.body.success, true);
        assert.equal(response.body.user.name, data.name);
        assert.equal(response.body.user.email, data.email);

        assert.equal(
            response.headers.location,
            `/users/${response.body.user.id}`,
        );
    });

    it("Created user can be retrieved", async () => {
        const agent = await loginAdmin();

        const data = createUserData();

        const created = await agent.post("/users").send(data).expect(201);

        const response = await request(app)
            .get(`/users/${created.body.user.id}`)
            .expect(200);

        assert.ok(response.text.includes(data.name));
    });

    it("Administrator can update a user", async () => {
        const agent = await loginAdmin();

        const created = await agent
            .post("/users")
            .send(createUserData())
            .expect(201);

        const data = createUserData({
            name: "Updated User",
            role: "Editor",
        });

        const response = await agent
            .put(`/users/${created.body.user.id}`)
            .send(data)
            .expect(200);

        assert.equal(response.body.user.name, data.name);
        assert.equal(response.body.user.role, "Editor");
    });

    it("Administrator can delete a user", async () => {
        const agent = await loginAdmin();

        const created = await agent
            .post("/users")
            .send(createUserData())
            .expect(201);

        const id = created.body.user.id;

        await agent.delete(`/users/${id}`).expect(200);

        await request(app).get(`/users/${id}`).expect(404);
    });

    it("Rejects missing user fields", async () => {
        const agent = await loginAdmin();

        await agent.post("/users").send({}).expect(400);
    });

    it("Rejects invalid user email", async () => {
        const agent = await loginAdmin();

        await agent
            .post("/users")
            .send(
                createUserData({
                    email: "invalid-email",
                }),
            )
            .expect(400);
    });

    it("Rejects invalid user role", async () => {
        const agent = await loginAdmin();

        await agent
            .post("/users")
            .send(
                createUserData({
                    role: "superadmin",
                }),
            )
            .expect(400);
    });

    it("Rejects duplicate user email", async () => {
        const agent = await loginAdmin();

        const data = createUserData();

        await agent.post("/users").send(data).expect(201);

        await agent.post("/users").send(data).expect(409);
    });

    it("Cannot update nonexistent user", async () => {
        const agent = await loginAdmin();

        await agent.put("/users/999999").send(createUserData()).expect(404);
    });

    it("Cannot delete nonexistent user", async () => {
        const agent = await loginAdmin();

        await agent.delete("/users/999999").expect(404);
    });

    it("Rejects invalid ID during update", async () => {
        const agent = await loginAdmin();

        await agent.put("/users/abc").send(createUserData()).expect(400);
    });

    it("Rejects invalid ID during deletion", async () => {
        const agent = await loginAdmin();

        await agent.delete("/users/abc").expect(400);
    });
});

// Articles CRUD.
describe("Articles CRUD", () => {
    function createArticleData(overrides = {}) {
        return {
            title: "Passport Authentication Test",
            description: "Testing Express authentication.",
            content: "Passport.js integration test content.",
            author: "Test Administrator",
            category: "Node.js",
            ...overrides,
        };
    }

    it("Administrator can create an article", async () => {
        const agent = await loginAdmin();

        const data = createArticleData();

        const response = await agent.post("/articles").send(data).expect(201);

        assert.equal(response.body.article.title, data.title);
        assert.equal(response.body.article.author, data.author);

        assert.equal(
            response.headers.location,
            `/articles/${response.body.article.id}`,
        );
    });

    it("Created article can be retrieved", async () => {
        const agent = await loginAdmin();

        const data = createArticleData();

        const created = await agent.post("/articles").send(data).expect(201);

        const response = await request(app)
            .get(`/articles/${created.body.article.id}`)
            .expect(200);

        assert.ok(response.text.includes(data.title));
    });

    it("Administrator can update an article", async () => {
        const agent = await loginAdmin();

        const created = await agent
            .post("/articles")
            .send(createArticleData())
            .expect(201);

        const data = createArticleData({
            title: "Updated Passport Article",
        });

        const response = await agent
            .put(`/articles/${created.body.article.id}`)
            .send(data)
            .expect(200);

        assert.equal(response.body.article.title, data.title);
    });

    it("Administrator can delete an article", async () => {
        const agent = await loginAdmin();

        const created = await agent
            .post("/articles")
            .send(createArticleData())
            .expect(201);

        const id = created.body.article.id;

        await agent.delete(`/articles/${id}`).expect(200);

        await request(app).get(`/articles/${id}`).expect(404);
    });

    it("Rejects missing article fields", async () => {
        const agent = await loginAdmin();

        await agent.post("/articles").send({}).expect(400);
    });

    it("Rejects empty article title", async () => {
        const agent = await loginAdmin();

        await agent
            .post("/articles")
            .send(
                createArticleData({
                    title: " ",
                }),
            )
            .expect(400);
    });

    it("Cannot update nonexistent article", async () => {
        const agent = await loginAdmin();

        await agent
            .put("/articles/999999")
            .send(createArticleData())
            .expect(404);
    });

    it("Cannot delete nonexistent article", async () => {
        const agent = await loginAdmin();

        await agent.delete("/articles/999999").expect(404);
    });

    it("Rejects invalid article ID during update", async () => {
        const agent = await loginAdmin();

        await agent.put("/articles/abc").send(createArticleData()).expect(400);
    });

    it("Rejects invalid article ID during deletion", async () => {
        const agent = await loginAdmin();

        await agent.delete("/articles/abc").expect(400);
    });
});

// Logout.
describe("Passport Logout", () => {
    it("Logout redirects to login page", async () => {
        const agent = request.agent(app);

        await registerUser(agent);

        await agent
            .post("/auth/logout")
            .expect(303)
            .expect("Location", "/auth/login");
    });

    it("Logout clears session cookie", async () => {
        const agent = request.agent(app);

        await registerUser(agent);

        const response = await agent.post("/auth/logout").expect(303);

        const cookies = response.headers["set-cookie"] || [];

        assert.ok(cookies.some((cookie) => cookie.startsWith("sessionId=;")));
    });

    it("Protected route is inaccessible after logout", async () => {
        const agent = request.agent(app);

        await registerUser(agent);

        await agent.get("/protected").expect(200);

        await agent.post("/auth/logout").expect(303);

        await agent.get("/protected").expect(401);
    });

    it("Profile is inaccessible after logout", async () => {
        const agent = request.agent(app);

        await registerUser(agent);

        await agent.post("/auth/logout").expect(303);

        await agent
            .get("/auth/profile")
            .expect(303)
            .expect("Location", "/auth/login");
    });

    it("Old session cookie cannot be reused after logout", async () => {
        const agent = request.agent(app);

        const registration = await agent
            .post("/auth/register")
            .send(createRegistrationData())
            .expect(303);

        const cookie = registration.headers["set-cookie"]
            .find((item) => item.startsWith("sessionId="))
            .split(";")[0];

        await agent.post("/auth/logout").expect(303);

        await request(app).get("/protected").set("Cookie", cookie).expect(401);
    });

    it("Logout preserves selected theme", async () => {
        const agent = request.agent(app);

        await registerUser(agent);

        await agent
            .post("/theme")
            .type("form")
            .send({
                theme: "dark",
                redirectTo: "/users",
            })
            .expect(303);

        await agent.post("/auth/logout").expect(303);

        const response = await agent.get("/users").expect(200);

        assert.match(response.text, /data-theme="dark"/);
    });

    it("User can authenticate again after logout", async () => {
        const agent = request.agent(app);

        const data = await registerUser(agent);

        await agent.post("/auth/logout").expect(303);

        await agent
            .post("/auth/login")
            .send({
                email: data.email,
                password: data.password,
            })
            .expect(303);

        await agent.get("/protected").expect(200);
    });
});
