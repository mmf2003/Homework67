import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";

// In-memory account storage.
const accounts = [];

// Find account by email.
export function findAccountByEmail(email) {
    return accounts.find(
        (account) => account.email === email.toLowerCase().trim(),
    );
}

// Find account by ID.
export function findAccountById(id) {
    return accounts.find((account) => account.id === id);
}

// Return account without password hash.
function sanitizeAccount(account) {
    return {
        id: account.id,
        name: account.name,
        email: account.email,
        role: account.role,
        createdAt: account.createdAt,
    };
}

// Internal account creation.
async function createAccountWithRole({ name, email, password, role }) {
    const normalizedEmail = email.toLowerCase().trim();

    if (findAccountByEmail(normalizedEmail)) {
        return null;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    // Prevent duplicate accounts.
    if (findAccountByEmail(normalizedEmail)) {
        return null;
    }

    const account = {
        id: randomUUID(),
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
        role,
        createdAt: new Date().toISOString(),
    };

    accounts.push(account);

    return sanitizeAccount(account);
}

// Register a regular user.
export async function createAccount({ name, email, password }) {
    return createAccountWithRole({
        name,
        email,
        password,
        role: "user",
    });
}

// Create administrator.
export async function createAdminAccount({ name, email, password }) {
    return createAccountWithRole({
        name,
        email,
        password,
        role: "admin",
    });
}

// Verify account password.
export async function verifyPassword(password, passwordHash) {
    return bcrypt.compare(password, passwordHash);
}
