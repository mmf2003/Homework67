import { ApiError } from "./ApiError.js";

import { parseArticleQuery } from "./articleQuery.js";

import { parseArticleProjection } from "./articleProjection.js";

export const CURSOR_DEFAULTS = Object.freeze({
    batchSize: 100,
    limit: 1000,
    maxBatchSize: 1000,
    maxLimit: 100000,
});

function parsePositiveInteger(value, field, defaultValue, maxValue) {
    if (value === undefined) {
        return defaultValue;
    }

    if (typeof value !== "string" || !/^\d+$/.test(value)) {
        throw ApiError.badRequest(`${field} must be a positive integer.`);
    }

    const number = Number(value);

    if (!Number.isSafeInteger(number) || number < 1) {
        throw ApiError.badRequest(`${field} must be a positive integer.`);
    }

    if (number > maxValue) {
        throw ApiError.badRequest(`${field} cannot exceed ${maxValue}.`);
    }

    return number;
}

export function parseCursorQuery(query = {}) {
    const options = parseArticleQuery(query);

    const batchSize = parsePositiveInteger(
        query.batchSize,
        "batchSize",
        CURSOR_DEFAULTS.batchSize,
        CURSOR_DEFAULTS.maxBatchSize,
    );

    const limit = parsePositiveInteger(
        query.limit,
        "limit",
        CURSOR_DEFAULTS.limit,
        CURSOR_DEFAULTS.maxLimit,
    );

    const projection = parseArticleProjection(query.fields);

    return {
        search: options.search,

        category: options.category,

        author: options.author,

        sort: options.sort,

        filter: options.filter,

        sortOptions: options.sortOptions,

        batchSize,

        limit,

        projection,
    };
}
