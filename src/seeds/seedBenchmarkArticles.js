import "dotenv/config";

import { connectDatabase, disconnectDatabase } from "../config/database.js";

import BenchmarkArticle from "../models/BenchmarkArticle.js";

const TOTAL = Number(process.argv[2] ?? 10000);

const BATCH_SIZE = 1000;

const AUTHORS = Array.from({ length: 50 }, (_, index) => `Author ${index + 1}`);

const CATEGORIES = [
    "Backend",
    "Frontend",
    "Database",
    "Frameworks",
    "DevOps",
    "JavaScript",
    "Node.js",
    "React",
    "Security",
    "Testing",
];

function createArticle(id) {
    const contentLength = 500 + (id % 1500);

    return {
        id,

        title: `Benchmark Article ${id}`,

        content: "A".repeat(contentLength),

        author: AUTHORS[id % AUTHORS.length],

        category: CATEGORIES[id % CATEGORIES.length],
    };
}

async function seedBenchmarkArticles() {
    if (!Number.isSafeInteger(TOTAL) || TOTAL < 1 || TOTAL > 100000) {
        throw new Error("Document count must be between 1 and 100000.");
    }

    await connectDatabase();

    try {
        await BenchmarkArticle.init();

        console.log(`Generating ${TOTAL} benchmark documents...`);

        const startedAt = performance.now();

        for (let start = 1; start <= TOTAL; start += BATCH_SIZE) {
            const end = Math.min(start + BATCH_SIZE - 1, TOTAL);

            const operations = [];

            for (let id = start; id <= end; id++) {
                operations.push({
                    updateOne: {
                        filter: { id },

                        update: {
                            $setOnInsert: createArticle(id),
                        },

                        upsert: true,
                    },
                });
            }

            await BenchmarkArticle.bulkWrite(operations, {
                ordered: false,
            });

            console.log(`Processed ${end}/${TOTAL} documents`);
        }

        const count = await BenchmarkArticle.countDocuments();

        const duration = performance.now() - startedAt;

        console.log("-----------------------------");

        console.log(`Collection: benchmark_articles`);

        console.log(`Total documents: ${count}`);

        console.log(`Duration: ${duration.toFixed(2)} ms`);

        console.log("Benchmark seed completed.");
    } finally {
        await disconnectDatabase();
    }
}

seedBenchmarkArticles().catch((error) => {
    console.error("Benchmark seed failed:", error.message);

    process.exitCode = 1;
});
