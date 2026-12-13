import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
    parseBenchmarkQuery,
    benchmarkArray,
    benchmarkCursor,
    benchmarkAggregation,
    compareBenchmarkResults,
    verifyBenchmarkResults,
    runArticleBenchmark,
    runBenchmark,
} from "../src/services/articleBenchmarkService.js";

import { ApiError } from "../src/utils/ApiError.js";

// TEST DATA

const documents = [
    {
        _id: 1,
        content: "Hello",
    },
    {
        _id: 2,
        content: "MongoDB",
    },
    {
        _id: 3,
        content: "Node.js",
    },
];

// MOCK COLLECTION

function createMockCollection(data = documents) {
    const state = {
        limit: null,
        batchSize: null,
        sort: null,
        filter: null,
        pipeline: null,
        arrayCalled: false,
        cursorClosed: false,
        aggregationClosed: false,
        aggregationOptions: null,
    };

    const collection = {
        find(filter) {
            state.filter = filter;

            let selectedDocuments = [...data];

            const cursor = {
                sort(options) {
                    state.sort = options;

                    return this;
                },

                limit(value) {
                    state.limit = value;

                    selectedDocuments = selectedDocuments.slice(0, value);

                    return this;
                },

                batchSize(value) {
                    state.batchSize = value;

                    return this;
                },

                async toArray() {
                    state.arrayCalled = true;

                    return selectedDocuments;
                },

                async close() {
                    state.cursorClosed = true;
                },

                async *[Symbol.asyncIterator]() {
                    for (const document of selectedDocuments) {
                        yield document;
                    }
                },
            };

            return cursor;
        },

        aggregate(pipeline, options) {
            state.pipeline = pipeline;

            state.aggregationOptions = options;

            const limitStage = pipeline.find(
                (stage) => stage.$limit !== undefined,
            );

            const selectedDocuments = data.slice(
                0,
                limitStage?.$limit ?? data.length,
            );

            const totalContentLength = selectedDocuments.reduce(
                (total, document) =>
                    total + [...(document.content ?? "")].length,
                0,
            );

            return {
                async next() {
                    if (!selectedDocuments.length) {
                        return null;
                    }

                    return {
                        documentsProcessed: selectedDocuments.length,

                        totalContentLength,

                        averageContentLength:
                            totalContentLength / selectedDocuments.length,
                    };
                },

                async close() {
                    state.aggregationClosed = true;
                },
            };
        },
    };

    return {
        collection,
        state,
    };
}

// RESULT HELPERS

function createResult(overrides = {}) {
    return {
        documentsProcessed: 3,
        totalContentLength: 19,
        averageContentLength: 6.333,
        ...overrides,
    };
}

function assertPerformanceMetrics(result) {
    const fields = [
        "executionTimeMs",
        "heapBeforeMb",
        "heapAfterMb",
        "heapDeltaMb",
        "sampledPeakHeapMb",
        "sampledPeakHeapIncreaseMb",
        "rssBeforeMb",
        "rssAfterMb",
        "rssDeltaMb",
        "sampledPeakRssMb",
        "documentsPerSecond",
        "documentsProcessed",
        "totalContentLength",
        "averageContentLength",
    ];

    for (const field of fields) {
        assert.ok(
            Number.isFinite(result[field]),
            `${field} must be a finite number`,
        );
    }

    assert.ok(result.executionTimeMs >= 0);

    assert.ok(result.documentsPerSecond >= 0);

    assert.ok(result.sampledPeakHeapIncreaseMb >= 0);
}

// QUERY VALIDATION

describe("Benchmark Query Validation", () => {
    it("should return default options", () => {
        assert.deepEqual(parseBenchmarkQuery(), {
            limit: 1000,
            batchSize: 1000,
        });
    });

    it("should parse string parameters", () => {
        assert.deepEqual(
            parseBenchmarkQuery({
                limit: "10000",
                batchSize: "500",
            }),
            {
                limit: 10000,
                batchSize: 500,
            },
        );
    });

    it("should parse numeric parameters", () => {
        assert.deepEqual(
            parseBenchmarkQuery({
                limit: 5000,
                batchSize: 100,
            }),
            {
                limit: 5000,
                batchSize: 100,
            },
        );
    });

    it("should support maximum values", () => {
        assert.deepEqual(
            parseBenchmarkQuery({
                limit: 100000,
                batchSize: 1000,
            }),
            {
                limit: 100000,
                batchSize: 1000,
            },
        );
    });

    it("should support minimum values", () => {
        assert.deepEqual(
            parseBenchmarkQuery({
                limit: 1,
                batchSize: 1,
            }),
            {
                limit: 1,
                batchSize: 1,
            },
        );
    });

    it("should use default batch size", () => {
        assert.deepEqual(
            parseBenchmarkQuery({
                limit: 10000,
            }),
            {
                limit: 10000,
                batchSize: 1000,
            },
        );
    });

    it("should use default limit", () => {
        assert.deepEqual(
            parseBenchmarkQuery({
                batchSize: 500,
            }),
            {
                limit: 1000,
                batchSize: 500,
            },
        );
    });

    const invalidLimits = [
        0,
        -1,
        100001,
        1.5,
        "abc",
        "",
        null,
        true,
        [],
        {},
        Infinity,
        NaN,
    ];

    for (const value of invalidLimits) {
        it(`should reject invalid limit: ${String(value)}`, () => {
            assert.throws(
                () =>
                    parseBenchmarkQuery({
                        limit: value,
                    }),
                ApiError,
            );
        });
    }

    const invalidBatchSizes = [
        0,
        -1,
        1001,
        2.5,
        "invalid",
        "",
        null,
        false,
        [],
        {},
        Infinity,
        NaN,
    ];

    for (const value of invalidBatchSizes) {
        it(`should reject invalid batch size: ${String(value)}`, () => {
            assert.throws(
                () =>
                    parseBenchmarkQuery({
                        batchSize: value,
                    }),
                ApiError,
            );
        });
    }
});

// ARRAY BENCHMARK

describe("Array Benchmark", () => {
    it("should process all documents", async () => {
        const { collection } = createMockCollection();

        const result = await benchmarkArray(collection, 3);

        assert.equal(result.method, "array");

        assert.equal(result.documentsProcessed, 3);

        assert.equal(result.totalContentLength, 19);

        assert.equal(result.averageContentLength, 6.333);
    });

    it("should use toArray", async () => {
        const { collection, state } = createMockCollection();

        await benchmarkArray(collection, 3);

        assert.equal(state.arrayCalled, true);
    });

    it("should apply document limit", async () => {
        const { collection, state } = createMockCollection();

        const result = await benchmarkArray(collection, 2);

        assert.equal(state.limit, 2);

        assert.equal(result.documentsProcessed, 2);

        assert.equal(result.totalContentLength, 12);

        assert.equal(result.averageContentLength, 6);
    });

    it("should sort documents by ID", async () => {
        const { collection, state } = createMockCollection();

        await benchmarkArray(collection, 3);

        assert.deepEqual(state.sort, { _id: 1 });
    });

    it("should handle empty collections", async () => {
        const { collection } = createMockCollection([]);

        const result = await benchmarkArray(collection, 1000);

        assert.equal(result.documentsProcessed, 0);

        assert.equal(result.totalContentLength, 0);

        assert.equal(result.averageContentLength, 0);
    });

    it("should return performance metrics", async () => {
        const { collection } = createMockCollection();

        const result = await benchmarkArray(collection, 3);

        assertPerformanceMetrics(result);
    });

    it("should handle missing content", async () => {
        const { collection } = createMockCollection([
            { _id: 1 },
            { _id: 2, content: null },
        ]);

        const result = await benchmarkArray(collection, 2);

        assert.equal(result.documentsProcessed, 2);

        assert.equal(result.totalContentLength, 0);
    });

    it("should count Unicode code points", async () => {
        const { collection } = createMockCollection([
            { _id: 1, content: "A😀B" },
        ]);

        const result = await benchmarkArray(collection, 1);

        assert.equal(result.totalContentLength, 3);
    });
});

// CURSOR BENCHMARK

describe("Cursor Benchmark", () => {
    it("should process all documents", async () => {
        const { collection } = createMockCollection();

        const result = await benchmarkCursor(collection, 3, 1000);

        assert.equal(result.method, "cursor");

        assert.equal(result.documentsProcessed, 3);

        assert.equal(result.totalContentLength, 19);

        assert.equal(result.averageContentLength, 6.333);
    });

    it("should apply batch size", async () => {
        const { collection, state } = createMockCollection();

        await benchmarkCursor(collection, 3, 500);

        assert.equal(state.batchSize, 500);
    });

    it("should apply document limit", async () => {
        const { collection, state } = createMockCollection();

        const result = await benchmarkCursor(collection, 2, 100);

        assert.equal(state.limit, 2);

        assert.equal(result.documentsProcessed, 2);

        assert.equal(result.totalContentLength, 12);
    });

    it("should not use toArray", async () => {
        const { collection, state } = createMockCollection();

        await benchmarkCursor(collection, 3, 100);

        assert.equal(state.arrayCalled, false);
    });

    it("should close cursor after processing", async () => {
        const { collection, state } = createMockCollection();

        await benchmarkCursor(collection, 3, 100);

        assert.equal(state.cursorClosed, true);
    });

    it("should close cursor when iteration fails", async () => {
        let closed = false;

        const collection = {
            find() {
                return {
                    sort() {
                        return this;
                    },

                    limit() {
                        return this;
                    },

                    batchSize() {
                        return this;
                    },

                    async *[Symbol.asyncIterator]() {
                        yield { content: "Hello" };

                        throw new Error("Cursor iteration failed");
                    },

                    async close() {
                        closed = true;
                    },
                };
            },
        };

        await assert.rejects(
            () => benchmarkCursor(collection, 10, 100),
            /Cursor iteration failed/,
        );

        assert.equal(closed, true);
    });

    it("should handle empty collections", async () => {
        const { collection, state } = createMockCollection([]);

        const result = await benchmarkCursor(collection, 1000, 100);

        assert.equal(result.documentsProcessed, 0);

        assert.equal(result.totalContentLength, 0);

        assert.equal(result.averageContentLength, 0);

        assert.equal(state.cursorClosed, true);
    });

    it("should return performance metrics", async () => {
        const { collection } = createMockCollection();

        const result = await benchmarkCursor(collection, 3, 100);

        assertPerformanceMetrics(result);
    });

    it("should count Unicode code points", async () => {
        const { collection } = createMockCollection([
            { _id: 1, content: "A😀B" },
        ]);

        const result = await benchmarkCursor(collection, 1, 100);

        assert.equal(result.totalContentLength, 3);
    });
});

// AGGREGATION BENCHMARK

describe("Aggregation Benchmark", () => {
    it("should calculate document statistics", async () => {
        const { collection } = createMockCollection();

        const result = await benchmarkAggregation(collection, 3);

        assert.equal(result.method, "aggregation");

        assert.equal(result.documentsProcessed, 3);

        assert.equal(result.totalContentLength, 19);

        assert.equal(result.averageContentLength, 6.333);
    });

    it("should use aggregation pipeline", async () => {
        const { collection, state } = createMockCollection();

        await benchmarkAggregation(collection, 3);

        assert.ok(Array.isArray(state.pipeline));

        assert.ok(state.pipeline.length > 0);
    });

    it("should apply sorting", async () => {
        const { collection, state } = createMockCollection();

        await benchmarkAggregation(collection, 3);

        assert.deepEqual(state.pipeline[0], {
            $sort: {
                _id: 1,
            },
        });
    });

    it("should apply limit", async () => {
        const { collection, state } = createMockCollection();

        const result = await benchmarkAggregation(collection, 2);

        assert.ok(state.pipeline.some((stage) => stage.$limit === 2));

        assert.equal(result.documentsProcessed, 2);

        assert.equal(result.totalContentLength, 12);
    });

    it("should use $strLenCP operator", async () => {
        const { collection, state } = createMockCollection();

        await benchmarkAggregation(collection, 3);

        const projection = state.pipeline.find(
            (stage) => stage.$project?.contentLength,
        );

        assert.ok(projection.$project.contentLength.$strLenCP);
    });

    it("should use $group operator", async () => {
        const { collection, state } = createMockCollection();

        await benchmarkAggregation(collection, 3);

        assert.ok(state.pipeline.some((stage) => stage.$group));
    });

    it("should use $sum operator", async () => {
        const { collection, state } = createMockCollection();

        await benchmarkAggregation(collection, 3);

        const group = state.pipeline.find((stage) => stage.$group);

        assert.deepEqual(group.$group.documentsProcessed, { $sum: 1 });

        assert.deepEqual(group.$group.totalContentLength, {
            $sum: "$contentLength",
        });
    });

    it("should use $avg operator", async () => {
        const { collection, state } = createMockCollection();

        await benchmarkAggregation(collection, 3);

        const group = state.pipeline.find((stage) => stage.$group);

        assert.deepEqual(group.$group.averageContentLength, {
            $avg: "$contentLength",
        });
    });

    it("should enable allowDiskUse", async () => {
        const { collection, state } = createMockCollection();

        await benchmarkAggregation(collection, 3);

        assert.equal(state.aggregationOptions.allowDiskUse, true);
    });

    it("should close aggregation cursor", async () => {
        const { collection, state } = createMockCollection();

        await benchmarkAggregation(collection, 3);

        assert.equal(state.aggregationClosed, true);
    });

    it("should close cursor when aggregation fails", async () => {
        let closed = false;

        const collection = {
            aggregate() {
                return {
                    async next() {
                        throw new Error("Aggregation failed");
                    },

                    async close() {
                        closed = true;
                    },
                };
            },
        };

        await assert.rejects(
            () => benchmarkAggregation(collection, 10),
            /Aggregation failed/,
        );

        assert.equal(closed, true);
    });

    it("should handle empty aggregation results", async () => {
        const { collection, state } = createMockCollection([]);

        const result = await benchmarkAggregation(collection, 1000);

        assert.equal(result.documentsProcessed, 0);

        assert.equal(result.totalContentLength, 0);

        assert.equal(result.averageContentLength, 0);

        assert.equal(state.aggregationClosed, true);
    });

    it("should return performance metrics", async () => {
        const { collection } = createMockCollection();

        const result = await benchmarkAggregation(collection, 3);

        assertPerformanceMetrics(result);
    });
});

// RESULT COMPARISON

describe("Benchmark Results Comparison", () => {
    it("should return true for identical results", () => {
        assert.equal(
            compareBenchmarkResults([
                createResult(),
                createResult(),
                createResult(),
            ]),
            true,
        );
    });

    it("should detect different document counts", () => {
        assert.equal(
            compareBenchmarkResults([
                createResult(),
                createResult({
                    documentsProcessed: 2,
                }),
                createResult(),
            ]),
            false,
        );
    });

    it("should detect different total content lengths", () => {
        assert.equal(
            compareBenchmarkResults([
                createResult(),
                createResult({
                    totalContentLength: 100,
                }),
                createResult(),
            ]),
            false,
        );
    });

    it("should detect different average content lengths", () => {
        assert.equal(
            compareBenchmarkResults([
                createResult(),
                createResult({
                    averageContentLength: 10,
                }),
                createResult(),
            ]),
            false,
        );
    });

    it("should support small rounding differences", () => {
        assert.equal(
            compareBenchmarkResults([
                createResult(),
                createResult({
                    averageContentLength: 6.3331,
                }),
                createResult(),
            ]),
            true,
        );
    });

    it("should reject empty results", () => {
        assert.equal(compareBenchmarkResults([]), false);
    });

    it("should reject incomplete results", () => {
        assert.equal(
            compareBenchmarkResults([createResult(), createResult()]),
            false,
        );
    });

    it("should reject undefined results", () => {
        assert.equal(compareBenchmarkResults(undefined), false);
    });

    it("should reject null results", () => {
        assert.equal(compareBenchmarkResults(null), false);
    });

    it("should reject non-array results", () => {
        assert.equal(compareBenchmarkResults({}), false);
    });

    it("should support legacy verifyBenchmarkResults export", () => {
        assert.equal(verifyBenchmarkResults, compareBenchmarkResults);

        assert.equal(
            verifyBenchmarkResults([
                createResult(),
                createResult(),
                createResult(),
            ]),
            true,
        );
    });
});

// INTEGRATION BETWEEN BENCHMARK METHODS

describe("Benchmark Methods Integration", () => {
    it("should return matching statistics for all methods", async () => {
        const { collection } = createMockCollection();

        const array = await benchmarkArray(collection, 3);

        const cursor = await benchmarkCursor(collection, 3, 1000);

        const aggregation = await benchmarkAggregation(collection, 3);

        assert.equal(
            verifyBenchmarkResults([array, cursor, aggregation]),
            true,
        );
    });

    it("should return matching results for empty data", async () => {
        const { collection } = createMockCollection([]);

        const array = await benchmarkArray(collection, 1000);

        const cursor = await benchmarkCursor(collection, 1000, 100);

        const aggregation = await benchmarkAggregation(collection, 1000);

        assert.equal(
            verifyBenchmarkResults([array, cursor, aggregation]),
            true,
        );
    });

    it("should return matching Unicode statistics", async () => {
        const { collection } = createMockCollection([
            { _id: 1, content: "Hello 😀" },
            { _id: 2, content: "MongoDB 🚀" },
            { _id: 3, content: "Node.js" },
        ]);

        const array = await benchmarkArray(collection, 3);

        const cursor = await benchmarkCursor(collection, 3, 100);

        const aggregation = await benchmarkAggregation(collection, 3);

        assert.equal(
            verifyBenchmarkResults([array, cursor, aggregation]),
            true,
        );
    });

    it("should return matching results for large datasets", async () => {
        const largeDataset = Array.from({ length: 10000 }, (_, index) => ({
            _id: index + 1,
            content: "MongoDB Benchmark",
        }));

        const { collection } = createMockCollection(largeDataset);

        const array = await benchmarkArray(collection, 10000);

        const cursor = await benchmarkCursor(collection, 10000, 1000);

        const aggregation = await benchmarkAggregation(collection, 10000);

        assert.equal(array.documentsProcessed, 10000);

        assert.equal(cursor.documentsProcessed, 10000);

        assert.equal(aggregation.documentsProcessed, 10000);

        assert.equal(
            verifyBenchmarkResults([array, cursor, aggregation]),
            true,
        );
    });
});

// MAIN SERVICE VALIDATION

describe("Main Benchmark Service", () => {
    it("should export runArticleBenchmark", () => {
        assert.equal(typeof runArticleBenchmark, "function");
    });

    it("should support legacy runBenchmark export", () => {
        assert.equal(runBenchmark, runArticleBenchmark);
    });

    it("should reject invalid limit before database access", async () => {
        await assert.rejects(
            () =>
                runArticleBenchmark({
                    limit: 0,
                }),
            ApiError,
        );
    });

    it("should reject invalid batch size before database access", async () => {
        await assert.rejects(
            () =>
                runArticleBenchmark({
                    batchSize: 1001,
                }),
            ApiError,
        );
    });
});
