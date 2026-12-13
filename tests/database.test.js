import { describe, it, afterEach, mock } from "node:test";

import assert from "node:assert/strict";
import mongoose from "mongoose";

import { connectDatabase, disconnectDatabase } from "../src/config/database.js";

const originalUri = process.env.MONGODB_URI;

afterEach(() => {
    mock.restoreAll();

    if (originalUri === undefined) {
        delete process.env.MONGODB_URI;
    } else {
        process.env.MONGODB_URI = originalUri;
    }
});

describe("MongoDB Database Configuration", () => {
    it("should reject missing MongoDB URI", async () => {
        delete process.env.MONGODB_URI;

        await assert.rejects(connectDatabase(), /MONGODB_URI is not defined/);
    });

    it("should connect using the configured URI", async () => {
        const uri = "mongodb://localhost:27017/homework65_test";

        process.env.MONGODB_URI = uri;

        const connect = mock.method(mongoose, "connect", async () => mongoose);

        const result = await connectDatabase();

        assert.equal(connect.mock.callCount(), 1);

        assert.deepEqual(connect.mock.calls[0].arguments, [
            uri,
            {
                serverSelectionTimeoutMS: 10000,
            },
        ]);

        assert.equal(result, mongoose.connection);
    });

    it("should propagate connection errors", async () => {
        process.env.MONGODB_URI = "mongodb://localhost:27017/homework65_test";

        mock.method(mongoose, "connect", async () => {
            throw new Error("Connection failed");
        });

        await assert.rejects(connectDatabase(), /Connection failed/);
    });

    it("should disconnect from MongoDB", async () => {
        const disconnect = mock.method(mongoose, "disconnect", async () => {});

        await disconnectDatabase();

        assert.equal(disconnect.mock.callCount(), 1);
    });

    it("should propagate disconnection errors", async () => {
        mock.method(mongoose, "disconnect", async () => {
            throw new Error("Disconnection failed");
        });

        await assert.rejects(disconnectDatabase(), /Disconnection failed/);
    });
});
