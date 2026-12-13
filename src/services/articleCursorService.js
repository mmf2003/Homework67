import Article from "../models/Article.js";

import { parseCursorQuery } from "../utils/articleCursorQuery.js";

// CREATE MONGODB CURSOR
export function createArticleCursor(query = {}) {
    const options = parseCursorQuery(query);

    const articleQuery = Article.find(options.filter)
        .sort(options.sortOptions)
        .limit(options.limit)
        .batchSize(options.batchSize)
        .lean();

    if (options.projection) {
        articleQuery.select(options.projection);
    }

    return articleQuery.cursor();
}

// ASYNC ARTICLE GENERATOR
export async function* streamArticles(query = {}) {
    const cursor = createArticleCursor(query);

    try {
        for await (const article of cursor) {
            yield article;
        }
    } finally {
        await cursor.close();
    }
}

// PROCESS ARTICLES ONE BY ONE
export async function processArticles(query = {}, onArticle) {
    if (typeof onArticle !== "function") {
        throw new TypeError("onArticle must be a function.");
    }

    let processedCount = 0;

    for await (const article of streamArticles(query)) {
        await onArticle(article);

        processedCount++;
    }

    return {
        processedCount,
    };
}

// COUNT ARTICLES USING CURSOR
export async function countArticlesWithCursor(query = {}) {
    let count = 0;

    for await (const article of streamArticles({
        ...query,
        fields: "id",
    })) {
        count++;
    }

    return {
        count,
    };
}
