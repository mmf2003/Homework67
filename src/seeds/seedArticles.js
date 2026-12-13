import "dotenv/config";

import { connectDatabase, disconnectDatabase } from "../config/database.js";

import Article from "../models/Article.js";
import { articles } from "../data/articles.js";

// Seed articles into MongoDB.
async function seedArticles() {
    try {
        console.log("Starting article seeding...");

        // Connect to MongoDB Atlas.
        await connectDatabase();

        // Ensure collection indexes are initialized.
        await Article.init();

        // Validate all articles before inserting.
        for (const data of articles) {
            const article = new Article(data);

            await article.validate();
        }

        let inserted = 0;
        let skipped = 0;

        // Insert articles without creating duplicates.
        for (const article of articles) {
            const result = await Article.updateOne(
                { id: article.id },
                {
                    $setOnInsert: {
                        id: article.id,
                        title: article.title,
                        description: article.description,
                        content: article.content,
                        author: article.author,
                        category: article.category,
                        createdAt: new Date(),
                        updatedAt: new Date(),
                    },
                },
                {
                    upsert: true,
                    runValidators: true,
                    timestamps: false,
                },
            );

            if (result.upsertedCount > 0) {
                inserted++;

                console.log(`Inserted: ${article.title}`);
            } else {
                skipped++;

                console.log(`Skipped: ${article.title}`);
            }
        }

        const total = await Article.countDocuments();

        console.log("\nArticle seeding completed.");
        console.log(`Inserted: ${inserted}`);
        console.log(`Skipped: ${skipped}`);
        console.log(`Total articles in database: ${total}`);
    } catch (error) {
        console.error("Article seeding failed:", error.message);

        process.exitCode = 1;
    } finally {
        try {
            await disconnectDatabase();
        } catch (error) {
            console.error("Database disconnect failed:", error.message);

            process.exitCode = 1;
        }
    }
}

seedArticles();
