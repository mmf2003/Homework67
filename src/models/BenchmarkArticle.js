import mongoose from "mongoose";

const benchmarkArticleSchema = new mongoose.Schema(
    {
        id: {
            type: Number,
            required: true,
            unique: true,
        },

        title: {
            type: String,
            required: true,
        },

        content: {
            type: String,
            required: true,
        },

        author: {
            type: String,
            required: true,
        },

        category: {
            type: String,
            required: true,
        },
    },
    {
        collection: "benchmark_articles",
        versionKey: false,
        timestamps: true,
    },
);

const BenchmarkArticle = mongoose.model(
    "BenchmarkArticle",
    benchmarkArticleSchema,
);

export default BenchmarkArticle;
