import Article from "../models/Article.js";

import { parseArticleQuery } from "../utils/articleQuery.js";

import { parseArticleProjection } from "../utils/articleProjection.js";

// GET ALL ARTICLES
export async function getAllArticles() {
    return Article.find().sort({ id: 1 }).lean().exec();
}

// GET ARTICLE BY ID
export async function getArticleById(id, fields) {
    const projection = parseArticleProjection(fields);

    const query = Article.findOne({ id });

    if (projection) {
        query.select(projection);
    }

    return query.lean().exec();
}

// COUNT ARTICLES
export async function countArticles() {
    return Article.countDocuments().exec();
}

// GET CATEGORIES
export async function getArticleCategories() {
    const categories = await Article.distinct("category").exec();

    return categories.sort((a, b) => a.localeCompare(b));
}

// GET AUTHORS
export async function getArticleAuthors() {
    const authors = await Article.distinct("author").exec();

    return authors.sort((a, b) => a.localeCompare(b));
}

// GET FILTERED ARTICLES
export async function getFilteredArticles(query = {}) {
    const options = parseArticleQuery(query);

    const projection = parseArticleProjection(query.fields);

    const [totalArticles, filteredTotal, categories, authors] =
        await Promise.all([
            countArticles(),

            Article.countDocuments(options.filter).exec(),

            getArticleCategories(),

            getArticleAuthors(),
        ]);

    const totalPages = Math.max(1, Math.ceil(filteredTotal / options.limit));

    const page = Math.min(options.page, totalPages);

    const skip = (page - 1) * options.limit;

    const articleQuery = Article.find(options.filter)
        .sort(options.sortOptions)
        .skip(skip)
        .limit(options.limit);

    // Apply MongoDB projection.
    if (projection) {
        articleQuery.select(projection);
    }

    const articles = await articleQuery.lean().exec();

    return {
        articles,
        categories,
        authors,

        filters: {
            search: options.search,
            category: options.category,
            author: options.author,
            sort: options.sort,
            limit: options.limit,
        },

        pagination: {
            page,

            limit: options.limit,

            totalArticles,

            filteredTotal,

            totalPages,

            hasPreviousPage: page > 1,

            hasNextPage: page < totalPages,

            startIndex: filteredTotal === 0 ? 0 : skip + 1,

            endIndex: Math.min(skip + articles.length, filteredTotal),
        },
    };
}
