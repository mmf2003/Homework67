const SORT_OPTIONS = {
    id_asc: { id: 1 },
    id_desc: { id: -1 },
    newest: { createdAt: -1, id: 1 },
    oldest: { createdAt: 1, id: 1 },
    title_asc: { title: 1, id: 1 },
    title_desc: { title: -1, id: 1 },
};

const ALLOWED_LIMITS = [2, 6, 12, 24];

function normalizeString(value, maxLength = 100) {
    if (typeof value !== "string") {
        return "";
    }

    return value.trim().slice(0, maxLength);
}

function normalizePage(value) {
    if (typeof value !== "string" || !/^\d+$/.test(value)) {
        return 1;
    }

    const page = Number(value);

    return Number.isSafeInteger(page) && page > 0 ? Math.min(page, 10000) : 1;
}

// Escape special regular expression characters.
function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Parse and validate article query parameters.
export function parseArticleQuery(query = {}) {
    const search = normalizeString(query.search);
    const category = normalizeString(query.category);
    const author = normalizeString(query.author);

    const requestedSort = normalizeString(query.sort);

    const sort = Object.hasOwn(SORT_OPTIONS, requestedSort)
        ? requestedSort
        : "id_asc";

    const requestedLimit = Number(normalizeString(query.limit));

    const limit = ALLOWED_LIMITS.includes(requestedLimit) ? requestedLimit : 6;

    const page = normalizePage(query.page);

    const filter = {};

    // Search by title, description and content.
    if (search) {
        const regex = new RegExp(escapeRegex(search), "i");

        filter.$or = [
            { title: regex },
            { description: regex },
            { content: regex },
        ];
    }

    // Filter by category.
    if (category) {
        filter.category = category;
    }

    // Filter by author.
    if (author) {
        filter.author = author;
    }

    return {
        search,
        category,
        author,
        sort,
        limit,
        page,
        filter,
        sortOptions: SORT_OPTIONS[sort],
    };
}
