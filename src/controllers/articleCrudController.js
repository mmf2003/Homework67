import {
    createArticle,
    createManyArticles,
    updateArticle,
    updateManyArticles,
    replaceArticle,
    deleteArticle,
    deleteManyArticles,
} from "../services/articleCrudService.js";

// POST /database/api/articles
export async function createDatabaseArticle(req, res, next) {
    try {
        const article = await createArticle(req.body);

        return res
            .status(201)
            .location(`/database/api/articles/${article.id}`)
            .json({
                success: true,
                message: "Article created successfully.",
                article,
            });
    } catch (error) {
        return next(error);
    }
}

// POST /database/api/articles/bulk
export async function createDatabaseArticles(req, res, next) {
    try {
        const articles = await createManyArticles(req.body);

        return res.status(201).json({
            success: true,
            message: "Articles created successfully.",
            insertedCount: articles.length,
            articles,
        });
    } catch (error) {
        return next(error);
    }
}

// PATCH /database/api/articles/:id
export async function updateDatabaseArticle(req, res, next) {
    try {
        const result = await updateArticle(req.params.id, req.body);

        return res.status(200).json({
            success: true,
            message: "Article update completed.",
            ...result,
        });
    } catch (error) {
        return next(error);
    }
}

// PATCH /database/api/articles/bulk
export async function updateDatabaseArticles(req, res, next) {
    try {
        const result = await updateManyArticles(req.body);

        return res.status(200).json({
            success: true,
            message: "Articles update completed.",
            ...result,
        });
    } catch (error) {
        return next(error);
    }
}

// PUT /database/api/articles/:id
export async function replaceDatabaseArticle(req, res, next) {
    try {
        const result = await replaceArticle(req.params.id, req.body);

        return res.status(200).json({
            success: true,
            message: "Article replacement completed.",
            ...result,
        });
    } catch (error) {
        return next(error);
    }
}

// DELETE /database/api/articles/:id
export async function deleteDatabaseArticle(req, res, next) {
    try {
        const result = await deleteArticle(req.params.id);

        return res.status(200).json({
            success: true,
            message: "Article deleted successfully.",
            ...result,
        });
    } catch (error) {
        return next(error);
    }
}

// DELETE /database/api/articles/bulk
export async function deleteDatabaseArticles(req, res, next) {
    try {
        const result = await deleteManyArticles(req.body);

        return res.status(200).json({
            success: true,
            message: "Articles deletion completed.",
            ...result,
        });
    } catch (error) {
        return next(error);
    }
}
