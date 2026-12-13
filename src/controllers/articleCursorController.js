import {
    streamArticles,
    countArticlesWithCursor,
} from "../services/articleCursorService.js";

import { parseCursorQuery } from "../utils/articleCursorQuery.js";

import { writeChunk } from "../utils/streamResponse.js";

// GET ARTICLES AS NDJSON STREAM

export async function streamDatabaseArticles(req, res, next) {
    try {
        const query = req.query ?? {};

        // Validate before sending response headers.
        parseCursorQuery(query);

        res.status(200);

        res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");

        res.setHeader("Cache-Control", "no-store");

        res.setHeader("X-Content-Type-Options", "nosniff");

        for await (const article of streamArticles(query)) {
            if (res.destroyed || res.writableEnded) {
                break;
            }

            const chunk = JSON.stringify(article) + "\n";

            const canContinue = await writeChunk(res, chunk);

            if (!canContinue) {
                break;
            }
        }

        if (!res.destroyed && !res.writableEnded) {
            res.end();
        }
    } catch (error) {
        if (res.destroyed) {
            return;
        }

        if (res.headersSent) {
            res.destroy(error);
            return;
        }

        res.removeHeader("Content-Type");

        return next(error);
    }
}

// COUNT DOCUMENTS USING CURSOR

export async function countDatabaseArticles(req, res, next) {
    try {
        const query = req.query ?? {};

        const options = parseCursorQuery(query);

        const result = await countArticlesWithCursor(query);

        return res.status(200).json({
            success: true,

            source: "MongoDB Atlas",

            method: "cursor",

            count: result.count,

            batchSize: options.batchSize,

            limit: options.limit,
        });
    } catch (error) {
        return next(error);
    }
}
