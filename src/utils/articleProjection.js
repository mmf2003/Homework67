import { ApiError } from "./ApiError.js";

const ALLOWED_FIELDS = Object.freeze([
    "_id",
    "id",
    "title",
    "description",
    "content",
    "author",
    "category",
    "createdAt",
    "updatedAt",
]);

export function parseArticleProjection(value) {
    if (value === undefined) {
        return null;
    }

    if (typeof value !== "string") {
        throw ApiError.badRequest("Fields must be a comma-separated string.");
    }

    const fields = [
        ...new Set(
            value
                .split(",")
                .map((field) => field.trim())
                .filter(Boolean),
        ),
    ];

    if (fields.length === 0) {
        throw ApiError.badRequest("At least one projection field is required.");
    }

    const invalidFields = fields.filter(
        (field) => !ALLOWED_FIELDS.includes(field),
    );

    if (invalidFields.length > 0) {
        throw ApiError.badRequest(
            `Invalid projection fields: ${invalidFields.join(", ")}.`,
        );
    }

    const projection = Object.fromEntries(fields.map((field) => [field, 1]));

    if (!fields.includes("_id")) {
        projection._id = 0;
    }

    return projection;
}
