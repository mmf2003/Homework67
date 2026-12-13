import mongoose from "mongoose";

const articleSchema = new mongoose.Schema(
    {
        id: {
            type: Number,
            required: [true, "Article ID is required."],
            unique: true,
            min: [1, "Article ID must be positive."],
            validate: {
                validator: Number.isSafeInteger,
                message: "Article ID must be an integer.",
            },
        },

        title: {
            type: String,
            required: [true, "Article title is required."],
            trim: true,
            minlength: [3, "Title must contain at least 3 characters."],
            maxlength: [200, "Title cannot exceed 200 characters."],
        },

        description: {
            type: String,
            required: [true, "Article description is required."],
            trim: true,
            minlength: [5, "Description must contain at least 5 characters."],
            maxlength: [500, "Description cannot exceed 500 characters."],
        },

        content: {
            type: String,
            required: [true, "Article content is required."],
            trim: true,
            minlength: [10, "Content must contain at least 10 characters."],
            maxlength: [20000, "Content cannot exceed 20000 characters."],
        },

        author: {
            type: String,
            required: [true, "Article author is required."],
            trim: true,
            minlength: [2, "Author must contain at least 2 characters."],
            maxlength: [100, "Author cannot exceed 100 characters."],
        },

        category: {
            type: String,
            required: [true, "Article category is required."],
            trim: true,
            minlength: [2, "Category must contain at least 2 characters."],
            maxlength: [100, "Category cannot exceed 100 characters."],
        },
    },
    {
        timestamps: true,
        collection: "articles",
        versionKey: false,
        strict: "throw",
    },
);

// Database indexes.
articleSchema.index({ category: 1 });
articleSchema.index({ author: 1 });
articleSchema.index({ createdAt: -1 });

articleSchema.index({
    title: "text",
    description: "text",
    content: "text",
});

const Article = mongoose.model("Article", articleSchema);

export default Article;
