import BenchmarkArticle from "../models/BenchmarkArticle.js";

import { ApiError } from "../utils/ApiError.js";

const BYTES_PER_MB = 1024 * 1024;

let benchmarkRunning = false;

// VALIDATION

function parseInteger(value, fallback, min, max) {
    if (value === undefined) {
        return fallback;
    }

    if (typeof value !== "string" && typeof value !== "number") {
        throw ApiError.badRequest("Invalid benchmark parameter.");
    }

    if (!/^\d+$/.test(String(value))) {
        throw ApiError.badRequest("Benchmark parameters must be integers.");
    }

    const number = Number(value);

    if (!Number.isSafeInteger(number) || number < min || number > max) {
        throw ApiError.badRequest(`Value must be between ${min} and ${max}.`);
    }

    return number;
}

export function parseBenchmarkQuery(query = {}) {
    return {
        limit: parseInteger(query.limit, 1000, 1, 100000),

        batchSize: parseInteger(query.batchSize, 100, 1, 1000),
    };
}

// ROUND NUMBERS

function round(value) {
    return Number(value.toFixed(3));
}

// MEMORY SNAPSHOT

function getMemorySnapshot() {
    const memory = process.memoryUsage();

    return {
        heapUsed: memory.heapUsed / BYTES_PER_MB,
        rss: memory.rss / BYTES_PER_MB,
    };
}

// COMMON RESULT

function createStatistics(count, totalContentLength) {
    return {
        documentsProcessed: count,

        totalContentLength,

        averageContentLength: count > 0 ? totalContentLength / count : 0,
    };
}

// ARRAY BENCHMARK

export async function benchmarkArray(limit) {
    const articles = await BenchmarkArticle.find()
        .sort({ id: 1 })
        .limit(limit)
        .select({
            content: 1,
            _id: 0,
        })
        .lean()
        .exec();

    let totalContentLength = 0;

    for (const article of articles) {
        totalContentLength += Array.from(article.content).length;
    }

    return createStatistics(articles.length, totalContentLength);
}

// CURSOR BENCHMARK

export async function benchmarkCursor(limit, batchSize) {
    const cursor = BenchmarkArticle.find()
        .sort({ id: 1 })
        .limit(limit)
        .select({
            content: 1,
            _id: 0,
        })
        .lean()
        .batchSize(batchSize)
        .cursor();

    let count = 0;

    let totalContentLength = 0;

    try {
        for await (const article of cursor) {
            count++;

            totalContentLength += Array.from(article.content).length;
        }

        return createStatistics(count, totalContentLength);
    } finally {
        await cursor.close();
    }
}

// AGGREGATION BENCHMARK

export async function benchmarkAggregation(limit) {
    const pipeline = [
        {
            $sort: {
                id: 1,
            },
        },

        {
            $limit: limit,
        },

        {
            $group: {
                _id: null,

                documentsProcessed: {
                    $sum: 1,
                },

                totalContentLength: {
                    $sum: {
                        $strLenCP: "$content",
                    },
                },

                averageContentLength: {
                    $avg: {
                        $strLenCP: "$content",
                    },
                },
            },
        },

        {
            $project: {
                _id: 0,
            },
        },
    ];

    const [result] = await BenchmarkArticle.aggregate(pipeline)
        .option({
            maxTimeMS: 60000,
        })
        .exec();

    return result ?? createStatistics(0, 0);
}

// PERFORMANCE MEASUREMENT

async function measure(method, operation) {
    if (typeof global.gc === "function") {
        global.gc();
    }

    const before = getMemorySnapshot();

    let peakHeap = before.heapUsed;
    let peakRss = before.rss;

    function sampleMemory() {
        const memory = getMemorySnapshot();

        peakHeap = Math.max(peakHeap, memory.heapUsed);

        peakRss = Math.max(peakRss, memory.rss);
    }

    const timer = setInterval(sampleMemory, 10);

    const startedAt = performance.now();

    try {
        const statistics = await operation();

        const duration = performance.now() - startedAt;

        sampleMemory();

        const after = getMemorySnapshot();

        return {
            method,

            executionTimeMs: round(duration),

            heapBeforeMb: round(before.heapUsed),

            heapAfterMb: round(after.heapUsed),

            heapDeltaMb: round(after.heapUsed - before.heapUsed),

            sampledPeakHeapMb: round(peakHeap),

            sampledPeakHeapIncreaseMb: round(peakHeap - before.heapUsed),

            rssBeforeMb: round(before.rss),

            rssAfterMb: round(after.rss),

            rssDeltaMb: round(after.rss - before.rss),

            sampledPeakRssMb: round(peakRss),

            documentsPerSecond:
                duration > 0
                    ? round(statistics.documentsProcessed / (duration / 1000))
                    : 0,

            ...statistics,
        };
    } finally {
        clearInterval(timer);
    }
}

// VERIFY RESULTS

export function verifyBenchmarkResults(results) {
    if (results.length === 0) {
        return false;
    }

    const first = results[0];

    return results.every(
        (result) =>
            result.documentsProcessed === first.documentsProcessed &&
            result.totalContentLength === first.totalContentLength &&
            Math.abs(result.averageContentLength - first.averageContentLength) <
                0.000001,
    );
}

// RUN COMPLETE BENCHMARK

export async function runArticleBenchmark(query = {}) {
    const options = parseBenchmarkQuery(query);

    if (benchmarkRunning) {
        throw new ApiError(409, "A benchmark is already running.");
    }

    benchmarkRunning = true;

    try {
        const availableDocuments = await BenchmarkArticle.countDocuments();

        const results = [];

        results.push(
            await measure("array", () => benchmarkArray(options.limit)),
        );

        results.push(
            await measure("cursor", () =>
                benchmarkCursor(options.limit, options.batchSize),
            ),
        );

        results.push(
            await measure("aggregation", () =>
                benchmarkAggregation(options.limit),
            ),
        );

        return {
            collection: "benchmark_articles",

            requestedDocuments: options.limit,

            availableDocuments,

            batchSize: options.batchSize,

            garbageCollectionEnabled: typeof global.gc === "function",

            resultsMatch: verifyBenchmarkResults(results),

            results,
        };
    } finally {
        benchmarkRunning = false;
    }
}
