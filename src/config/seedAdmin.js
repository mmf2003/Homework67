import "dotenv/config";

import { createAdminAccount, findAccountByEmail } from "../models/authModel.js";

export async function seedAdmin() {
    const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

    // Skip initialization if credentials are missing.
    if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
        console.warn("[AUTH] Admin credentials are not configured.");

        return;
    }

    const email = ADMIN_EMAIL.trim().toLowerCase();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(email) || email.length > 254) {
        throw new Error("Invalid ADMIN_EMAIL.");
    }

    if (
        ADMIN_PASSWORD.length < 12 ||
        Buffer.byteLength(ADMIN_PASSWORD, "utf8") > 72
    ) {
        throw new Error(
            "ADMIN_PASSWORD must contain at least 12 characters and no more than 72 bytes.",
        );
    }

    if (findAccountByEmail(email)) {
        return;
    }

    const admin = await createAdminAccount({
        name: ADMIN_NAME || "Administrator",
        email,
        password: ADMIN_PASSWORD,
    });

    if (!admin) {
        throw new Error("Failed to initialize admin account.");
    }

    console.log("[AUTH] Administrator account initialized.");
}
