import { describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import express from "express";
import request from "supertest";
import bcrypt from "bcryptjs";

// Test environment.
process.env.NODE_ENV = "test";
process.env.SESSION_SECRET = "homework64-advanced-test-secret-123456789";
process.env.SESSION_MAX_AGE = "604800000";

const { default: app } = await import("../src/app.js");

const { seedAdmin } = await import("../src/config/seedAdmin.js");

const { errorHandler } = await import("../src/middleware/errorHandler.js");

const {
    createAccount,
    createAdminAccount,
    findAccountByEmail,
    findAccountById,
    verifyPassword,
} = await import("../src/models/authModel.js");

const { default: passport } = await import("../src/config/passport.js");

const { register, logout, getAdmin } =
    await import("../src/controllers/authController.js");

const { setTheme } = await import("../src/controllers/themeController.js");

// Test helpers.
const PASSWORD = "AdvancedTest123456";

const uniqueEmail = () => `${randomUUID()}@example.com`;

function accountData(overrides = {}) {
    return {
        name: "Advanced Test User",
        email: uniqueEmail(),
        password: PASSWORD,
        confirmPassword: PASSWORD,
        ...overrides,
    };
}

// Temporarily override environment variables.
async function withEnv(values, callback) {
    const previous = Object.fromEntries(
        Object.keys(values).map((key) => [key, process.env[key]]),
    );

    try {
        for (const [key, value] of Object.entries(values)) {
            if (value === undefined) {
                delete process.env[key];
            } else {
                process.env[key] = String(value);
            }
        }

        return await callback();
    } finally {
        for (const [key, value] of Object.entries(previous)) {
            if (value === undefined) {
                delete process.env[key];
            } else {
                process.env[key] = value;
            }
        }
    }
}

// Find cookie by name.
const cookieOf = (response, name) =>
    (response.headers["set-cookie"] || []).find((item) =>
        item.startsWith(`${name}=`),
    );

// ========================================
// 1. Advanced Error Handling
// ========================================

describe("Advanced Error Handling", () => {
    it("Handles malformed JSON", async () => {
        const response = await request(app)
            .post("/auth/login")
            .set("Content-Type", "application/json")
            .send('{"email":')
            .expect(400);

        assert.equal(response.text, "Invalid JSON");
    });

    it("Handles unexpected server errors", async () => {
        const testApp = express();

        testApp.get("/error", (req, res, next) => {
            next(new Error("Internal test error"));
        });

        testApp.use(errorHandler);

        const response = await request(testApp).get("/error").expect(500);

        assert.equal(response.text, "Internal Server Error");
    });

    it("Does not expose internal error details", async () => {
        const testApp = express();

        testApp.get("/error", (req, res, next) => {
            next(new Error("Sensitive internal information"));
        });

        testApp.use(errorHandler);

        const response = await request(testApp).get("/error").expect(500);

        assert.doesNotMatch(response.text, /Sensitive internal information/);
    });

    it("Delegates errors when headers are sent", () => {
        const error = new Error("Headers sent");
        const next = mock.fn();

        errorHandler(error, {}, { headersSent: true }, next);

        assert.equal(next.mock.callCount(), 1);

        assert.equal(next.mock.calls[0].arguments[0], error);
    });
});

// ========================================
// 2. Advanced Theme Validation
// ========================================

describe("Advanced Theme Validation", () => {
    for (const [label, body] of [
        ["missing", {}],
        ["unsupported", { theme: "blue" }],
        ["non-string", { theme: 123 }],
    ]) {
        it(`Rejects ${label} theme`, async () => {
            const response = await request(app)
                .post("/theme")
                .send(body)
                .expect(400);

            assert.equal(response.text, "Invalid theme");
        });
    }

    for (const [label, redirectTo, expected] of [
        ["missing redirect", undefined, "/users"],
        ["external redirect", "https://example.com", "/users"],
        ["protocol-relative redirect", "//example.com", "/users"],
        ["non-string redirect", 123, "/users"],
        ["article redirect", "/articles/1", "/articles/1"],
        ["profile redirect", "/auth/profile", "/auth/profile"],
    ]) {
        it(`Validates ${label}`, async () => {
            await request(app)
                .post("/theme")
                .send({
                    theme: "dark",
                    redirectTo,
                })
                .expect(303)
                .expect("Location", expected);
        });
    }

    it("Theme cookie is HttpOnly and SameSite Lax", async () => {
        const response = await request(app)
            .post("/theme")
            .send({ theme: "dark" })
            .expect(303);

        const cookie = cookieOf(response, "theme");

        assert.ok(cookie);
        assert.match(cookie, /HttpOnly/i);
        assert.match(cookie, /SameSite=Lax/i);
    });

    it("Theme cookie uses Secure in production", async () => {
        await withEnv({ NODE_ENV: "production" }, async () => {
            const response = await request(app)
                .post("/theme")
                .send({ theme: "dark" })
                .expect(303);

            assert.match(cookieOf(response, "theme"), /;\s*Secure(?:;|$)/i);
        });
    });

    it("Handles absent request body", () => {
        const res = {
            status: mock.fn(() => res),
            send: mock.fn(),
        };

        setTheme({}, res);

        assert.equal(res.status.mock.calls[0].arguments[0], 400);
    });
});

// ========================================
// 3. Advanced Authentication Model
// ========================================

describe("Advanced Authentication Model", () => {
    it("Finds account by ID", async () => {
        const account = await createAccount(accountData());

        assert.equal(findAccountById(account.id).email, account.email);
    });

    it("Returns undefined for unknown ID", () => {
        assert.equal(findAccountById(randomUUID()), undefined);
    });

    it("Returns undefined for unknown email", () => {
        assert.equal(findAccountByEmail(uniqueEmail()), undefined);
    });

    it("Normalizes email lookup", async () => {
        const account = await createAccount(accountData());

        const found = findAccountByEmail(`  ${account.email.toUpperCase()}  `);

        assert.equal(found.id, account.id);
    });

    it("Rejects duplicate accounts", async () => {
        const data = accountData();

        assert.ok(await createAccount(data));
        assert.equal(await createAccount(data), null);
    });

    it("Prevents concurrent duplicate accounts", async () => {
        const data = accountData();

        const results = await Promise.all([
            createAccount(data),
            createAccount(data),
        ]);

        assert.equal(results.filter(Boolean).length, 1);

        assert.equal(results.filter((item) => item === null).length, 1);
    });

    it("Stores hashed password", async () => {
        const data = accountData();

        await createAccount(data);

        const stored = findAccountByEmail(data.email);

        assert.ok(stored.passwordHash);

        assert.notEqual(stored.passwordHash, data.password);

        assert.equal(stored.password, undefined);
    });

    for (const valid of [true, false]) {
        it(`Verifies ${valid ? "correct" : "incorrect"} password`, async () => {
            const data = accountData();

            await createAccount(data);

            const stored = findAccountByEmail(data.email);

            const result = await verifyPassword(
                valid ? data.password : "WrongPassword123",
                stored.passwordHash,
            );

            assert.equal(result, valid);
        });
    }

    it("Returns sanitized account", async () => {
        const account = await createAccount(accountData());

        assert.equal(account.password, undefined);
        assert.equal(account.passwordHash, undefined);
        assert.equal(account.role, "user");
    });

    it("Creates administrator", async () => {
        const account = await createAdminAccount(accountData());

        assert.equal(account.role, "admin");
        assert.equal(account.passwordHash, undefined);
    });
});

// ========================================
// 4. Advanced Admin Initialization
// ========================================

describe("Advanced Admin Initialization", () => {
    for (const key of ["ADMIN_EMAIL", "ADMIN_PASSWORD"]) {
        it(`Skips initialization without ${key}`, async () => {
            await withEnv(
                {
                    ADMIN_EMAIL: uniqueEmail(),
                    ADMIN_PASSWORD: PASSWORD,
                    [key]: undefined,
                },
                async () => {
                    await assert.doesNotReject(seedAdmin());
                },
            );
        });
    }

    for (const [label, overrides, pattern] of [
        [
            "invalid email",
            { ADMIN_EMAIL: "invalid-email" },
            /Invalid ADMIN_EMAIL/,
        ],
        [
            "long email",
            {
                ADMIN_EMAIL: `${"a".repeat(255)}@example.com`,
            },
            /Invalid ADMIN_EMAIL/,
        ],
        ["short password", { ADMIN_PASSWORD: "short" }, /ADMIN_PASSWORD/],
        ["long password", { ADMIN_PASSWORD: "a".repeat(73) }, /ADMIN_PASSWORD/],
    ]) {
        it(`Rejects ${label}`, async () => {
            await withEnv(
                {
                    ADMIN_EMAIL: uniqueEmail(),
                    ADMIN_PASSWORD: PASSWORD,
                    ...overrides,
                },
                async () => {
                    await assert.rejects(seedAdmin(), pattern);
                },
            );
        });
    }

    it("Uses default administrator name", async () => {
        const email = uniqueEmail();

        await withEnv(
            {
                ADMIN_NAME: undefined,
                ADMIN_EMAIL: email,
                ADMIN_PASSWORD: PASSWORD,
            },
            async () => {
                await seedAdmin();

                const account = findAccountByEmail(email);

                assert.equal(account.name, "Administrator");

                assert.equal(account.role, "admin");
            },
        );
    });

    it("Does not recreate existing administrator", async () => {
        const email = uniqueEmail();

        await withEnv(
            {
                ADMIN_NAME: "Test Admin",
                ADMIN_EMAIL: email,
                ADMIN_PASSWORD: PASSWORD,
            },
            async () => {
                await seedAdmin();

                const first = findAccountByEmail(email);

                await seedAdmin();

                const second = findAccountByEmail(email);

                assert.equal(second.id, first.id);
            },
        );
    });

    it("Normalizes administrator email", async () => {
        const email = uniqueEmail();

        await withEnv(
            {
                ADMIN_EMAIL: `  ${email.toUpperCase()}  `,
                ADMIN_PASSWORD: PASSWORD,
            },
            async () => {
                await seedAdmin();

                assert.equal(findAccountByEmail(email).email, email);
            },
        );
    });

    it("Handles concurrent admin initialization", async () => {
        await withEnv(
            {
                ADMIN_EMAIL: uniqueEmail(),
                ADMIN_PASSWORD: PASSWORD,
            },
            async () => {
                const results = await Promise.allSettled([
                    seedAdmin(),
                    seedAdmin(),
                ]);

                const fulfilled = results.filter(
                    (item) => item.status === "fulfilled",
                );

                const rejected = results.filter(
                    (item) => item.status === "rejected",
                );

                assert.equal(fulfilled.length, 1);
                assert.equal(rejected.length, 1);

                assert.match(
                    rejected[0].reason.message,
                    /Failed to initialize admin account/,
                );
            },
        );
    });
});

// ========================================
// 5. Advanced Session Configuration
// ========================================

describe("Advanced Session Configuration", () => {
    const loadConfig = () =>
        import(`../src/config/session.js?test=${randomUUID()}`);

    async function sessionApp(trustProxy = false) {
        const { sessionConfig } = await loadConfig();

        const testApp = express();

        if (trustProxy) {
            testApp.set("trust proxy", 1);
        }

        testApp.use(sessionConfig);

        testApp.get("/", (req, res) => {
            req.session.test = true;

            res.json({
                maxAge: req.session.cookie.originalMaxAge,
            });
        });

        return testApp;
    }

    for (const value of [undefined, "short"]) {
        it(`Rejects ${
            value === undefined ? "missing" : "short"
        } session secret`, async () => {
            await withEnv({ SESSION_SECRET: value }, async () => {
                await assert.rejects(
                    loadConfig(),
                    /SESSION_SECRET is missing or too short/,
                );
            });
        });
    }

    for (const value of ["0", "-1", "invalid", "1.5", "9007199254740992"]) {
        it(`Rejects invalid SESSION_MAX_AGE: ${value}`, async () => {
            await withEnv({ SESSION_MAX_AGE: value }, async () => {
                await assert.rejects(loadConfig(), /Invalid SESSION_MAX_AGE/);
            });
        });
    }

    for (const [value, expected] of [
        [undefined, 604800000],
        ["3600000", 3600000],
    ]) {
        it(`Uses ${
            value === undefined ? "default" : "custom"
        } session lifetime`, async () => {
            await withEnv(
                {
                    NODE_ENV: "test",
                    SESSION_MAX_AGE: value,
                },
                async () => {
                    const testApp = await sessionApp();

                    const response = await request(testApp)
                        .get("/")
                        .expect(200);

                    assert.equal(response.body.maxAge, expected);
                },
            );
        });
    }

    it("Does not issue uninitialized session cookie", async () => {
        const response = await request(app).get("/users").expect(200);

        assert.equal(cookieOf(response, "sessionId"), undefined);
    });

    it("Production cookie uses Secure and HttpOnly", async () => {
        await withEnv({ NODE_ENV: "production" }, async () => {
            const testApp = await sessionApp(true);

            const response = await request(testApp)
                .get("/")
                .set("X-Forwarded-Proto", "https")
                .expect(200);

            const cookie = cookieOf(response, "sessionId");

            assert.ok(cookie);
            assert.match(cookie, /;\s*Secure(?:;|$)/i);
            assert.match(cookie, /HttpOnly/i);
            assert.match(cookie, /SameSite=Lax/i);
        });
    });

    it("Production does not issue Secure cookie over HTTP", async () => {
        await withEnv({ NODE_ENV: "production" }, async () => {
            const testApp = await sessionApp();

            const response = await request(testApp).get("/").expect(200);

            assert.equal(cookieOf(response, "sessionId"), undefined);
        });
    });
});

// ========================================
// 6. Advanced Passport Scenarios
// ========================================

describe("Advanced Passport Scenarios", () => {
    const serialize = (user) =>
        new Promise((resolve, reject) => {
            passport.serializeUser(user, (error, value) => {
                if (error) {
                    reject(error);
                } else {
                    resolve(value);
                }
            });
        });

    const deserialize = (id) =>
        new Promise((resolve, reject) => {
            passport.deserializeUser(id, (error, value) => {
                if (error) {
                    reject(error);
                } else {
                    resolve(value);
                }
            });
        });

    it("Serializes account ID", async () => {
        const id = randomUUID();

        const result = await serialize({
            id,
            email: uniqueEmail(),
        });

        assert.equal(result, id);
    });

    it("Deserializes existing account by ID", async () => {
        const account = await createAccount(accountData());

        const user = await deserialize(account.id);

        assert.equal(user.id, account.id);
        assert.equal(user.email, account.email);
        assert.equal(user.passwordHash, undefined);
    });

    it("Rejects unknown deserialized account", async () => {
        const user = await deserialize(randomUUID());

        assert.equal(user, false);
    });

    it("Rejects invalid serialized ID type", async () => {
        const user = await deserialize(123);

        assert.equal(user, false);
    });

    it("Handles password comparison failure", async (t) => {
        const data = accountData();

        await createAccount(data);

        t.mock.method(bcrypt, "compare", async () => {
            throw new Error("Comparison failed");
        });

        const response = await request(app)
            .post("/auth/login")
            .send({
                email: data.email,
                password: data.password,
            })
            .expect(500);

        assert.equal(response.text, "Internal Server Error");
    });
});

// ========================================
// 7. Advanced Authentication Controller
// ========================================

describe("Advanced Authentication Controller", () => {
    it("Rejects registration name longer than 100 characters", async () => {
        await request(app)
            .post("/auth/register")
            .send(
                accountData({
                    name: "a".repeat(101),
                }),
            )
            .expect(400);
    });

    it("Rejects non-string registration name", async () => {
        await request(app)
            .post("/auth/register")
            .send(
                accountData({
                    name: 123,
                }),
            )
            .expect(400);
    });

    it("Rejects whitespace-only login email", async () => {
        await request(app)
            .post("/auth/login")
            .send({
                email: "   ",
                password: PASSWORD,
            })
            .expect(400);
    });

    it("Rejects login password longer than 72 bytes", async () => {
        await request(app)
            .post("/auth/login")
            .send({
                email: uniqueEmail(),
                password: "a".repeat(73),
            })
            .expect(400);
    });

    it("Forwards registration login errors", async () => {
        const error = new Error("Registration login failed");

        const next = mock.fn();

        const req = {
            body: accountData(),

            login(user, callback) {
                callback(error);
            },
        };

        await register(req, {}, next);

        assert.equal(next.mock.callCount(), 1);

        assert.equal(next.mock.calls[0].arguments[0], error);
    });

    it("Forwards login session errors", async (t) => {
        const error = new Error("Login session failed");

        t.mock.method(passport, "authenticate", (strategy, callback) => {
            return (req, res, next) => {
                req.login = (user, done) => {
                    done(error);
                };

                callback(null, {
                    id: randomUUID(),
                    name: "Test User",
                    email: uniqueEmail(),
                    role: "user",
                });
            };
        });

        const response = await request(app)
            .post("/auth/login")
            .send({
                email: uniqueEmail(),
                password: PASSWORD,
            })
            .expect(500);

        assert.equal(response.text, "Internal Server Error");
    });

    it("Forwards password hashing errors", async (t) => {
        const error = new Error("Hashing failed");

        t.mock.method(bcrypt, "hash", async () => {
            throw error;
        });

        const next = mock.fn();

        await register(
            {
                body: accountData(),
            },
            {},
            next,
        );

        assert.equal(next.mock.callCount(), 1);

        assert.equal(next.mock.calls[0].arguments[0], error);
    });

    it("Forwards Passport logout errors", () => {
        const error = new Error("Logout failed");

        const next = mock.fn();

        const req = {
            logout(callback) {
                callback(error);
            },
        };

        logout(req, {}, next);

        assert.equal(next.mock.callCount(), 1);

        assert.equal(next.mock.calls[0].arguments[0], error);
    });

    it("Forwards session destruction errors", () => {
        const error = new Error("Session destruction failed");

        const next = mock.fn();

        const req = {
            logout(callback) {
                callback(null);
            },

            session: {
                destroy(callback) {
                    callback(error);
                },
            },
        };

        logout(req, {}, next);

        assert.equal(next.mock.callCount(), 1);

        assert.equal(next.mock.calls[0].arguments[0], error);
    });

    it("Admin controller returns success response", () => {
        const res = {
            json: mock.fn(),
        };

        const req = {
            user: {
                role: "admin",
            },
        };

        getAdmin(req, res);

        assert.equal(res.json.mock.callCount(), 1);

        assert.deepEqual(res.json.mock.calls[0].arguments[0], {
            message: "Admin access granted.",
        });
    });
});
