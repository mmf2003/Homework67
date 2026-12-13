// CONTENT LENGTH EXPRESSION

function contentLength() {
    return {
        $strLenCP: {
            $ifNull: ["$content", ""],
        },
    };
}

// EMPTY SUMMARY

export const EMPTY_SUMMARY = Object.freeze({
    totalArticles: 0,
    uniqueAuthors: 0,
    uniqueCategories: 0,
    totalContentLength: 0,
    averageContentLength: 0,
    minContentLength: 0,
    maxContentLength: 0,
    averageArticlesPerAuthor: 0,
});

// EMPTY CONTENT STATISTICS

export const EMPTY_CONTENT_STATS = Object.freeze({
    totalArticles: 0,
    totalContentLength: 0,
    averageContentLength: 0,
    minContentLength: 0,
    maxContentLength: 0,
    averageTitleLength: 0,
    averageDescriptionLength: 0,
});

// SUMMARY PIPELINE

export function buildSummaryPipeline(filter = {}) {
    return [
        {
            $match: filter,
        },
        {
            $project: {
                author: 1,
                category: 1,
                contentLength: contentLength(),
            },
        },
        {
            $group: {
                _id: null,

                totalArticles: {
                    $sum: 1,
                },

                authors: {
                    $addToSet: "$author",
                },

                categories: {
                    $addToSet: "$category",
                },

                totalContentLength: {
                    $sum: "$contentLength",
                },

                averageContentLength: {
                    $avg: "$contentLength",
                },

                minContentLength: {
                    $min: "$contentLength",
                },

                maxContentLength: {
                    $max: "$contentLength",
                },
            },
        },
        {
            $project: {
                _id: 0,

                totalArticles: 1,

                uniqueAuthors: {
                    $size: "$authors",
                },

                uniqueCategories: {
                    $size: "$categories",
                },

                totalContentLength: 1,

                averageContentLength: {
                    $round: ["$averageContentLength", 2],
                },

                minContentLength: 1,

                maxContentLength: 1,

                averageArticlesPerAuthor: {
                    $cond: [
                        {
                            $gt: [{ $size: "$authors" }, 0],
                        },
                        {
                            $round: [
                                {
                                    $divide: [
                                        "$totalArticles",
                                        { $size: "$authors" },
                                    ],
                                },
                                2,
                            ],
                        },
                        0,
                    ],
                },
            },
        },
    ];
}

// CATEGORY STATISTICS PIPELINE

export function buildCategoriesPipeline(filter = {}, limit = 10) {
    return [
        {
            $match: filter,
        },
        {
            $project: {
                category: 1,
                author: 1,
                contentLength: contentLength(),
            },
        },
        {
            $group: {
                _id: "$category",

                articleCount: {
                    $sum: 1,
                },

                authors: {
                    $addToSet: "$author",
                },

                totalContentLength: {
                    $sum: "$contentLength",
                },

                averageContentLength: {
                    $avg: "$contentLength",
                },
            },
        },
        {
            $project: {
                _id: 0,

                category: "$_id",

                articleCount: 1,

                uniqueAuthors: {
                    $size: "$authors",
                },

                totalContentLength: 1,

                averageContentLength: {
                    $round: ["$averageContentLength", 2],
                },
            },
        },
        {
            $sort: {
                articleCount: -1,
                category: 1,
            },
        },
        {
            $limit: limit,
        },
    ];
}

// AUTHOR STATISTICS PIPELINE

export function buildAuthorsPipeline(filter = {}, limit = 10) {
    return [
        {
            $match: filter,
        },
        {
            $project: {
                author: 1,
                category: 1,
                contentLength: contentLength(),
            },
        },
        {
            $group: {
                _id: "$author",

                articleCount: {
                    $sum: 1,
                },

                categories: {
                    $addToSet: "$category",
                },

                totalContentLength: {
                    $sum: "$contentLength",
                },

                averageContentLength: {
                    $avg: "$contentLength",
                },
            },
        },
        {
            $project: {
                _id: 0,

                author: "$_id",

                articleCount: 1,

                uniqueCategories: {
                    $size: "$categories",
                },

                totalContentLength: 1,

                averageContentLength: {
                    $round: ["$averageContentLength", 2],
                },
            },
        },
        {
            $sort: {
                articleCount: -1,
                author: 1,
            },
        },
        {
            $limit: limit,
        },
    ];
}

// CONTENT STATISTICS PIPELINE

export function buildContentPipeline(filter = {}) {
    return [
        {
            $match: filter,
        },
        {
            $project: {
                contentLength: contentLength(),

                titleLength: {
                    $strLenCP: {
                        $ifNull: ["$title", ""],
                    },
                },

                descriptionLength: {
                    $strLenCP: {
                        $ifNull: ["$description", ""],
                    },
                },
            },
        },
        {
            $group: {
                _id: null,

                totalArticles: {
                    $sum: 1,
                },

                totalContentLength: {
                    $sum: "$contentLength",
                },

                averageContentLength: {
                    $avg: "$contentLength",
                },

                minContentLength: {
                    $min: "$contentLength",
                },

                maxContentLength: {
                    $max: "$contentLength",
                },

                averageTitleLength: {
                    $avg: "$titleLength",
                },

                averageDescriptionLength: {
                    $avg: "$descriptionLength",
                },
            },
        },
        {
            $project: {
                _id: 0,

                totalArticles: 1,

                totalContentLength: 1,

                averageContentLength: {
                    $round: ["$averageContentLength", 2],
                },

                minContentLength: 1,

                maxContentLength: 1,

                averageTitleLength: {
                    $round: ["$averageTitleLength", 2],
                },

                averageDescriptionLength: {
                    $round: ["$averageDescriptionLength", 2],
                },
            },
        },
    ];
}

// COMBINED ANALYTICS PIPELINE

export function buildDashboardPipeline(filter = {}, limit = 10) {
    return [
        {
            $match: filter,
        },
        {
            $facet: {
                summary: buildSummaryPipeline().slice(1),

                categories: buildCategoriesPipeline({}, limit).slice(1),

                authors: buildAuthorsPipeline({}, limit).slice(1),

                content: buildContentPipeline().slice(1),
            },
        },
    ];
}
