import { ApiError } from "../utils/ApiError.js";

// Require an authenticated user.
export function requireDatabaseAuth(req, res, next) {
    if (
        typeof req.isAuthenticated !== "function" ||
        !req.isAuthenticated() ||
        !req.user
    ) {
        return next(ApiError.unauthorized());
    }

    return next();
}

// Require administrator privileges.
export function requireDatabaseAdmin(req, res, next) {
    if (req.user?.role !== "admin") {
        return next(ApiError.forbidden("Administrator privileges required."));
    }

    return next();
}

// Require JSON for database write operations.
export function requireDatabaseJson(req, res, next) {
    if (!req.is("application/json")) {
        return next(
            new ApiError(415, "Content-Type must be application/json."),
        );
    }

    return next();
}
