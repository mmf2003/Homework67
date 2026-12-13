import passport from "../config/passport.js";

import { createAccount, findAccountByEmail } from "../models/authModel.js";

// Return safe user data.
function getSafeUser(account) {
    return {
        id: account.id,
        name: account.name,
        email: account.email,
        role: account.role,
        createdAt: account.createdAt,
    };
}

// Render registration page.
export function getRegisterPage(req, res) {
    if (req.isAuthenticated()) {
        return res.redirect(303, "/auth/profile");
    }

    return res.render("ejs/register.ejs", {
        title: "Register",
        error: null,
        formData: {
            name: "",
            email: "",
        },
    });
}

// Register a new user.
export async function register(req, res, next) {
    try {
        const { name, email, password, confirmPassword } = req.body ?? {};

        const formData = {
            name: typeof name === "string" ? name.trim() : "",
            email: typeof email === "string" ? email.trim().toLowerCase() : "",
        };

        function renderError(status, message) {
            return res.status(status).render("ejs/register.ejs", {
                title: "Register",
                error: message,
                formData,
            });
        }

        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string" ||
            typeof confirmPassword !== "string"
        ) {
            return renderError(400, "All fields are required.");
        }

        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (formData.name.length < 2 || formData.name.length > 100) {
            return renderError(
                400,
                "Name must contain between 2 and 100 characters.",
            );
        }

        if (!emailPattern.test(formData.email) || formData.email.length > 254) {
            return renderError(400, "Enter a valid email address.");
        }

        if (password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
            return renderError(
                400,
                "Password must contain at least 8 characters and no more than 72 bytes.",
            );
        }

        if (password !== confirmPassword) {
            return renderError(400, "Passwords do not match.");
        }

        const existingAccount = await findAccountByEmail(formData.email);

        if (existingAccount) {
            return renderError(409, "Email is already registered.");
        }

        const account = await createAccount({
            name: formData.name,
            email: formData.email,
            password,
        });

        // Handle concurrent duplicate registration.
        if (!account) {
            return renderError(409, "Email is already registered.");
        }

        // Authenticate the registered user.
        req.login(getSafeUser(account), (error) => {
            if (error) {
                return next(error);
            }

            return res.redirect(303, "/auth/profile");
        });
    } catch (error) {
        return next(error);
    }
}

// Render login page.
export function getLoginPage(req, res) {
    if (req.isAuthenticated()) {
        return res.redirect(303, "/auth/profile");
    }

    return res.render("ejs/login.ejs", {
        title: "Login",
        error: null,
        formData: {
            email: "",
        },
    });
}

// Authenticate user with Passport.
export function login(req, res, next) {
    const { email, password } = req.body ?? {};

    const formData = {
        email: typeof email === "string" ? email.trim().toLowerCase() : "",
    };

    if (
        typeof email !== "string" ||
        typeof password !== "string" ||
        !formData.email ||
        formData.email.length > 254 ||
        !password ||
        Buffer.byteLength(password, "utf8") > 72
    ) {
        return res.status(400).render("ejs/login.ejs", {
            title: "Login",
            error: "Valid email and password are required.",
            formData,
        });
    }

    return passport.authenticate("local", (error, user, info) => {
        if (error) {
            return next(error);
        }

        if (!user) {
            return res.status(401).render("ejs/login.ejs", {
                title: "Login",
                error: info?.message || "Invalid email or password.",
                formData,
            });
        }

        req.login(user, (loginError) => {
            if (loginError) {
                return next(loginError);
            }

            return res.redirect(303, "/auth/profile");
        });
    })(req, res, next);
}

// Render authenticated user profile.
export function getProfile(req, res) {
    return res.render("ejs/profile.ejs", {
        title: "Profile",
        user: req.user,
        currentUser: req.user,
        message: null,
        error: null,
    });
}

// Return authenticated user as JSON.
export function getMe(req, res) {
    return res.json({
        user: getSafeUser(req.user),
    });
}

// Administrator route.
export function getAdmin(req, res) {
    return res.json({
        message: "Admin access granted.",
    });
}

// Logout and destroy server-side session.
export function logout(req, res, next) {
    req.logout((error) => {
        if (error) {
            return next(error);
        }

        req.session.destroy((sessionError) => {
            if (sessionError) {
                return next(sessionError);
            }

            res.clearCookie("sessionId", {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "lax",
                path: "/",
            });

            return res.redirect(303, "/auth/login");
        });
    });
}
