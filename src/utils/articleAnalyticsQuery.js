import { ApiError } from "./ApiError.js";

import { parseArticleQuery } from "./articleQuery.js";

export const ANALYTICS_DEFAULTS = Object.freeze({
    limit: 10,
    maxLimit: 100,
});

export function parseAnalyticsQuery(query = {}) {
    const options = parseArticleQuery(query);

    let limit = ANALYTICS_DEFAULTS.limit;

    if (query.limit !== undefined) {
        if (typeof query.limit !== "string" || !/^\d+$/.test(query.limit)) {
            throw ApiError.badRequest("limit must be a positive integer.");
        }

        limit = Number(query.limit);

        if (!Number.isSafeInteger(limit) || limit < 1) {
            throw ApiError.badRequest("limit must be a positive integer.");
        }

        if (limit > ANALYTICS_DEFAULTS.maxLimit) {
            throw ApiError.badRequest(
                `limit cannot exceed ${ANALYTICS_DEFAULTS.maxLimit}.`,
            );
        }
    }

    return {
        search: options.search,
        category: options.category,
        author: options.author,
        filter: options.filter,
        limit,
    };
}
