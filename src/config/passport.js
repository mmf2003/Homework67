import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import bcrypt from "bcryptjs";

import { findAccountByEmail, findAccountById } from "../models/authModel.js";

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

// Configure Passport Local Strategy.
passport.use(
    new LocalStrategy(
        {
            usernameField: "email",
            passwordField: "password",
        },

        async (email, password, done) => {
            try {
                if (
                    typeof email !== "string" ||
                    typeof password !== "string" ||
                    Buffer.byteLength(password, "utf8") > 72
                ) {
                    return done(null, false, {
                        message: "Invalid email or password.",
                    });
                }

                const normalizedEmail = email.trim().toLowerCase();

                const account = await findAccountByEmail(normalizedEmail);

                if (!account) {
                    return done(null, false, {
                        message: "Invalid email or password.",
                    });
                }

                const isPasswordValid = await bcrypt.compare(
                    password,
                    account.passwordHash,
                );

                if (!isPasswordValid) {
                    return done(null, false, {
                        message: "Invalid email or password.",
                    });
                }

                return done(null, getSafeUser(account));
            } catch (error) {
                return done(error);
            }
        },
    ),
);

// Store only the account ID in the session.
passport.serializeUser((user, done) => {
    return done(null, user.id);
});

// Restore authenticated user from the session.
passport.deserializeUser(async (id, done) => {
    try {
        const account = await findAccountById(id);

        if (!account) {
            return done(null, false);
        }

        return done(null, getSafeUser(account));
    } catch (error) {
        return done(error);
    }
});

export default passport;
