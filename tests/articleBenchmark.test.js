import { describe, it, afterEach, mock } from "node:test";

import assert from "node:assert/strict";

import BenchmarkArticle from "../src/models/BenchmarkArticle.js";

import {
    parseBenchmarkQuery,
    benchmarkArray,
    benchmarkCursor,
    benchmarkAggregation,
    verifyBenchmarkResults,
} from "../src/services/articleBenchmarkService.js";

afterEach(() => {
    mock.restoreAll();
});

const documents = [
    { content: "Hello" },
    { content: "MongoDB" },
    { content: "Node.js" },
];

const expected = {
    documentsProcessed: 3,
    totalContentLength: 19,
    averageContentLength: 19 / 3,
};

function mockQuery() {
    const query = {};

    for (const method of ["sort", "limit", "select", "lean", "batchSize"]) {
        query[method] = mock.fn(() => query);
    }

    query.exec = mock.fn(async () => documents);

    mock.method(BenchmarkArticle, "find", () => query);

    return query;
}

// VALIDATION TESTS

describe("Benchmark Query Validation", () => {
    it("should return default options", () => {
        assert.deepEqual(parseBenchmarkQuery(), {
            limit: 1000,
            batchSize: 100,
        });
    });

    it("should parse custom options", () => {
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

    for (const value of ["0", "-1", "100001", "abc", "1.5", ["100", "200"]]) {
        it(`should reject invalid limit ${value}`, () => {
            assert.throws(() =>
                parseBenchmarkQuery({
                    limit: value,
                }),
            );
        });
    }

    for (const value of ["0", "-1", "1001", "abc", "1.5"]) {
        it(`should reject invalid batchSize ${value}`, () => {
            assert.throws(() =>
                parseBenchmarkQuery({
                    batchSize: value,
                }),
            );
        });
    }
});

// ARRAY TESTS

describe("Array Benchmark", () => {
    it("should calculate article statistics", async () => {
        mockQuery();

        const result = await benchmarkArray(3);

        assert.deepEqual(result, expected);
    });

    it("should apply the document limit", async () => {
        const query = mockQuery();

        await benchmarkArray(3);

        assert.equal(query.limit.mock.calls[0].arguments[0], 3);
    });

    it("should handle empty results", async () => {
        const query = mockQuery();

        query.exec = async () => [];

        const result = await benchmarkArray(3);

        assert.deepEqual(result, {
            documentsProcessed: 0,
            totalContentLength: 0,
            averageContentLength: 0,
        });
    });
});

// CURSOR TESTS

describe("Cursor Benchmark", () => {
    it("should calculate statistics and close cursor", async () => {
        const query = mockQuery();

        const close = mock.fn(async () => {});

        query.cursor = () => ({
            close,

            async *[Symbol.asyncIterator]() {
                yield* documents;
            },
        });

        const result = await benchmarkCursor(3, 100);

        assert.deepEqual(result, expected);

        assert.equal(close.mock.callCount(), 1);
    });

    it("should apply batch size", async () => {
        const query = mockQuery();

        query.cursor = () => ({
            close: async () => {},

            async *[Symbol.asyncIterator]() {
                yield* documents;
            },
        });

        await benchmarkCursor(3, 500);

        assert.equal(query.batchSize.mock.calls[0].arguments[0], 500);
    });

    it("should close cursor after iteration error", async () => {
        const query = mockQuery();

        const close = mock.fn(async () => {});

        query.cursor = () => ({
            close,

            async *[Symbol.asyncIterator]() {
                yield documents[0];

                throw new Error("Cursor failed");
            },
        });

        await assert.rejects(() => benchmarkCursor(3, 100), /Cursor failed/);

        assert.equal(close.mock.callCount(), 1);
    });
});

// AGGREGATION TESTS

describe("Aggregation Benchmark", () => {
    it("should return aggregation statistics", async () => {
        const aggregation = {};

        aggregation.option = () => aggregation;

        aggregation.exec = async () => [expected];

        mock.method(BenchmarkArticle, "aggregate", () => aggregation);

        const result = await benchmarkAggregation(3);

        assert.deepEqual(result, expected);

        const pipeline = BenchmarkArticle.aggregate.mock.calls[0].arguments[0];

        assert.deepEqual(pipeline[1], { $limit: 3 });

        assert.ok(pipeline[2].$group);
    });

    it("should handle empty aggregation results", async () => {
        const aggregation = {};

        aggregation.option = () => aggregation;

        aggregation.exec = async () => [];

        mock.method(BenchmarkArticle, "aggregate", () => aggregation);

        const result = await benchmarkAggregation(3);

        assert.deepEqual(result, {
            documentsProcessed: 0,
            totalContentLength: 0,
            averageContentLength: 0,
        });
    });
});

// RESULT COMPARISON TESTS

describe("Benchmark Result Verification", () => {
    it("should accept identical results", () => {
        assert.equal(
            verifyBenchmarkResults([expected, expected, expected]),
            true,
        );
    });

    it("should detect different document counts", () => {
        assert.equal(
            verifyBenchmarkResults([
                expected,
                {
                    ...expected,
                    documentsProcessed: 2,
                },
            ]),
            false,
        );
    });

    it("should detect different content lengths", () => {
        assert.equal(
            verifyBenchmarkResults([
                expected,
                {
                    ...expected,
                    totalContentLength: 20,
                },
            ]),
            false,
        );
    });

    it("should reject an empty result list", () => {
        assert.equal(verifyBenchmarkResults([]), false);
    });
});
