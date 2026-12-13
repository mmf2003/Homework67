export class ApiError extends Error {
    constructor(statusCode, message, details = null) {
        super(message);

        this.name = "ApiError";
        this.statusCode = statusCode;
        this.details = details;

        Error.captureStackTrace(this, ApiError);
    }

    static badRequest(message, details = null) {
        return new ApiError(400, message, details);
    }

    static unauthorized(message = "Authentication required.") {
        return new ApiError(401, message);
    }

    static forbidden(message = "Access denied.") {
        return new ApiError(403, message);
    }

    static notFound(message = "Resource not found.") {
        return new ApiError(404, message);
    }

    static conflict(message = "Resource already exists.") {
        return new ApiError(409, message);
    }

    static internal(message = "Internal server error.") {
        return new ApiError(500, message);
    }
}
