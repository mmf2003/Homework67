import { ApiError } from "./ApiError.js";

export const MAX_BULK_SIZE = 100;

export const ARTICLE_FIELDS = Object.freeze([
    "id",
    "title",
    "description",
    "content",
    "author",
    "category",
]);

export const UPDATABLE_FIELDS = Object.freeze([
    "title",
    "description",
    "content",
    "author",
    "category",
]);

const FIELD_RULES = Object.freeze({
    title: {
        min: 3,
        max: 200,
    },

    description: {
        min: 5,
        max: 500,
    },

    content: {
        min: 10,
        max: 20000,
    },

    author: {
        min: 2,
        max: 100,
    },

    category: {
        min: 2,
        max: 100,
    },
});

// Check whether a value is a plain object.
function isPlainObject(value) {
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
        return false;
    }

    const prototype = Object.getPrototypeOf(value);

    return prototype === Object.prototype || prototype === null;
}

// Validate request object.
function validateObject(value, name = "Request body") {
    if (!isPlainObject(value)) {
        throw ApiError.badRequest(`${name} must be an object.`);
    }
}

// Reject unknown or forbidden fields.
function validateAllowedFields(data, allowedFields) {
    const invalidFields = Object.keys(data).filter(
        (field) => !allowedFields.includes(field),
    );

    if (invalidFields.length > 0) {
        throw ApiError.badRequest(
            "Unknown or forbidden fields.",
            invalidFields,
        );
    }
}

// Validate numeric article ID.
export function validateArticleId(value) {
    if (typeof value !== "number" && typeof value !== "string") {
        throw ApiError.badRequest("Invalid article ID.");
    }

    if (typeof value === "string" && !/^\d+$/.test(value)) {
        throw ApiError.badRequest("Invalid article ID.");
    }

    const id = Number(value);

    if (!Number.isSafeInteger(id) || id <= 0) {
        throw ApiError.badRequest("Invalid article ID.");
    }

    return id;
}

// Validate and normalize a string field.
function validateStringField(field, value) {
    if (typeof value !== "string") {
        throw ApiError.badRequest(`${field} must be a string.`);
    }

    const normalized = value.trim();

    const rules = FIELD_RULES[field];

    if (normalized.length < rules.min) {
        throw ApiError.badRequest(
            `${field} must contain at least ${rules.min} characters.`,
        );
    }

    if (normalized.length > rules.max) {
        throw ApiError.badRequest(
            `${field} cannot exceed ${rules.max} characters.`,
        );
    }

    return normalized;
}

// Validate a complete article.
export function validateCreateArticle(data) {
    validateObject(data);

    validateAllowedFields(data, ARTICLE_FIELDS);

    const result = {};

    for (const field of ARTICLE_FIELDS) {
        if (!Object.hasOwn(data, field)) {
            throw ApiError.badRequest(`${field} is required.`);
        }

        if (field === "id") {
            result.id = validateArticleId(data.id);
        } else {
            result[field] = validateStringField(field, data[field]);
        }
    }

    return result;
}

// Validate multiple articles.
export function validateCreateManyArticles(data) {
    validateObject(data);

    validateAllowedFields(data, ["articles"]);

    if (!Array.isArray(data.articles)) {
        throw ApiError.badRequest("articles must be an array.");
    }

    if (data.articles.length === 0) {
        throw ApiError.badRequest("At least one article is required.");
    }

    if (data.articles.length > MAX_BULK_SIZE) {
        throw ApiError.badRequest(`Maximum bulk size is ${MAX_BULK_SIZE}.`);
    }

    const articles = data.articles.map(validateCreateArticle);

    const ids = articles.map((article) => article.id);

    if (new Set(ids).size !== ids.length) {
        throw ApiError.badRequest("Duplicate article IDs in request.");
    }

    return articles;
}

// Validate partial article update.
export function validateUpdateArticle(data) {
    validateObject(data);

    validateAllowedFields(data, UPDATABLE_FIELDS);

    const fields = Object.keys(data);

    if (fields.length === 0) {
        throw ApiError.badRequest("At least one update field is required.");
    }

    const result = {};

    for (const field of fields) {
        result[field] = validateStringField(field, data[field]);
    }

    return result;
}

// Validate a list of article IDs.
export function validateArticleIds(ids) {
    if (!Array.isArray(ids)) {
        throw ApiError.badRequest("ids must be an array.");
    }

    if (ids.length === 0) {
        throw ApiError.badRequest("At least one article ID is required.");
    }

    if (ids.length > MAX_BULK_SIZE) {
        throw ApiError.badRequest(`Maximum bulk size is ${MAX_BULK_SIZE}.`);
    }

    const normalized = ids.map(validateArticleId);

    return [...new Set(normalized)];
}

// Validate bulk article update.
export function validateUpdateManyArticles(data) {
    validateObject(data);

    validateAllowedFields(data, ["ids", "updates"]);

    return {
        ids: validateArticleIds(data.ids),

        updates: validateUpdateArticle(data.updates),
    };
}

// Validate full article replacement.
export function validateReplaceArticle(id, data) {
    const articleId = validateArticleId(id);

    validateObject(data);

    validateAllowedFields(data, ARTICLE_FIELDS);

    if (Object.hasOwn(data, "id") && validateArticleId(data.id) !== articleId) {
        throw ApiError.badRequest("Article ID cannot be changed.");
    }

    return validateCreateArticle({
        ...data,
        id: articleId,
    });
}

// Validate bulk deletion request.
export function validateDeleteManyArticles(data) {
    if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw ApiError.badRequest("Request body must be an object.");
    }

    const unknownFields = Object.keys(data).filter((field) => field !== "ids");

    if (unknownFields.length > 0) {
        throw ApiError.badRequest("Unknown or forbidden fields.");
    }

    if (!Array.isArray(data.ids) || data.ids.length === 0) {
        throw ApiError.badRequest("At least one article ID is required.");
    }

    if (data.ids.length > 100) {
        throw ApiError.badRequest("A maximum of 100 article IDs is allowed.");
    }

    const ids = [...new Set(data.ids.map((id) => validateArticleId(id)))];

    return { ids };
}
