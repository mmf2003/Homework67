import { ApiError } from "../utils/ApiError.js";

export function databaseErrorHandler(error, req, res, next) {
    if (res.headersSent) {
        return next(error);
    }

    // Application validation errors.
    if (error instanceof ApiError) {
        return res.status(error.statusCode).json({
            success: false,
            message: error.message,

            ...(error.details !== null && {
                details: error.details,
            }),
        });
    }

    // Duplicate unique index.
    if (error.code === 11000) {
        return res.status(409).json({
            success: false,
            message: "Article ID already exists.",
        });
    }

    // Mongoose schema validation.
    if (error.name === "ValidationError") {
        const details = Object.values(error.errors ?? {}).map((item) => ({
            field: item.path,
            message: item.message,
        }));

        return res.status(400).json({
            success: false,
            message: "Article validation failed.",
            details,
        });
    }

    // Invalid data types.
    if (error.name === "CastError") {
        return res.status(400).json({
            success: false,
            message: "Invalid field value.",
        });
    }

    // Unknown schema fields.
    if (error.name === "StrictModeError") {
        return res.status(400).json({
            success: false,
            message: "Unknown or forbidden field.",
        });
    }

    // Database connection errors.
    if (
        error.name === "MongoServerSelectionError" ||
        error.name === "MongooseServerSelectionError" ||
        error.name === "MongoNetworkError"
    ) {
        return res.status(503).json({
            success: false,
            message: "Database is temporarily unavailable.",
        });
    }

    // Unexpected server errors.
    console.error("Database operation failed:", error.name);

    return res.status(500).json({
        success: false,
        message: "Internal server error.",
    });
}
