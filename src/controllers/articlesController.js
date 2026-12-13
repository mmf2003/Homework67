import { articles } from "../data/articles.js";

// GET /articles
export const getArticles = (req, res) => {
    return res.render("ejs/articles.ejs", {
        title: "Articles",
        articles,
    });
};

// POST /articles
export const createArticle = (req, res) => {
    const { title, description, content, author, category } = req.body ?? {};

    const fields = [title, description, content, author, category];

    if (fields.some((field) => typeof field !== "string" || !field.trim())) {
        return res.status(400).json({
            message: "All article fields are required.",
        });
    }

    const newArticle = {
        id: Math.max(0, ...articles.map((item) => item.id)) + 1,
        title: title.trim(),
        description: description.trim(),
        content: content.trim(),
        author: author.trim(),
        category: category.trim(),
    };

    articles.push(newArticle);

    return res.location(`/articles/${newArticle.id}`).status(201).json({
        message: "Article created successfully.",
        article: newArticle,
    });
};

// GET /articles/:articleId
export const getArticleById = (req, res) => {
    const article = articles.find(
        (item) => item.id === Number(req.params.articleId),
    );

    if (!article) {
        return res.status(404).type("text").send("Article not found");
    }

    return res.render("ejs/article.ejs", {
        title: "Article Details",
        article,
    });
};

// PUT /articles/:articleId
export const updateArticle = (req, res) => {
    const articleId = Number(req.params.articleId);

    const article = articles.find((item) => item.id === articleId);

    if (!article) {
        return res.status(404).json({
            message: "Article not found.",
        });
    }

    const { title, description, content, author, category } = req.body ?? {};

    const fields = [title, description, content, author, category];

    if (fields.some((field) => typeof field !== "string" || !field.trim())) {
        return res.status(400).json({
            message: "All article fields are required.",
        });
    }

    Object.assign(article, {
        title: title.trim(),
        description: description.trim(),
        content: content.trim(),
        author: author.trim(),
        category: category.trim(),
    });

    return res.status(200).json({
        message: "Article updated successfully.",
        article,
    });
};

// DELETE /articles/:articleId
export const deleteArticle = (req, res) => {
    const articleId = Number(req.params.articleId);

    const articleIndex = articles.findIndex((item) => item.id === articleId);

    if (articleIndex === -1) {
        return res.status(404).json({
            message: "Article not found.",
        });
    }

    const [deletedArticle] = articles.splice(articleIndex, 1);

    return res.status(200).json({
        message: "Article deleted successfully.",
        article: deletedArticle,
    });
};
