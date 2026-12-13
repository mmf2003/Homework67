import { streamArticles } from "../services/articleCursorService.js";

import { parseCursorQuery } from "../utils/articleCursorQuery.js";

import { writeChunk } from "../utils/streamResponse.js";

import {
    getExportFields,
    createCsvHeader,
    createCsvRow,
    createExportFilename,
} from "../utils/articleExport.js";

// EXPORT RESPONSE HEADERS

function setExportHeaders(res, extension, contentType) {
    const filename = createExportFilename(extension);

    res.status(200);

    res.setHeader("Content-Type", contentType);

    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);

    res.setHeader("Cache-Control", "no-store");

    res.setHeader("X-Content-Type-Options", "nosniff");
}

// STREAM ERROR HANDLER

function handleExportError(error, res, next) {
    if (res.destroyed) {
        return;
    }

    if (res.headersSent) {
        res.destroy(error);
        return;
    }

    res.removeHeader("Content-Type");
    res.removeHeader("Content-Disposition");

    return next(error);
}

// EXPORT ARTICLES AS CSV

export async function exportArticlesCsv(req, res, next) {
    try {
        const query = req.query ?? {};

        parseCursorQuery(query);

        const fields = getExportFields(query.fields);

        const exportQuery = {
            ...query,
            fields: fields.join(","),
        };

        setExportHeaders(res, "csv", "text/csv; charset=utf-8");

        let headerWritten = false;

        for await (const article of streamArticles(exportQuery)) {
            if (res.destroyed || res.writableEnded) {
                return;
            }

            if (!headerWritten) {
                const canContinue = await writeChunk(
                    res,
                    "\uFEFF" + createCsvHeader(fields),
                );

                if (!canContinue) {
                    return;
                }

                headerWritten = true;
            }

            const canContinue = await writeChunk(
                res,
                createCsvRow(article, fields),
            );

            if (!canContinue) {
                return;
            }
        }

        // Empty collection: return CSV header only.
        if (!headerWritten) {
            const canContinue = await writeChunk(
                res,
                "\uFEFF" + createCsvHeader(fields),
            );

            if (!canContinue) {
                return;
            }
        }

        if (!res.destroyed && !res.writableEnded) {
            res.end();
        }
    } catch (error) {
        return handleExportError(error, res, next);
    }
}

// EXPORT ARTICLES AS JSON

export async function exportArticlesJson(req, res, next) {
    try {
        const query = req.query ?? {};

        parseCursorQuery(query);

        setExportHeaders(res, "json", "application/json; charset=utf-8");

        let firstArticle = true;

        for await (const article of streamArticles(query)) {
            if (res.destroyed || res.writableEnded) {
                return;
            }

            const prefix = firstArticle ? "[\n" : ",\n";

            const chunk = prefix + JSON.stringify(article);

            const canContinue = await writeChunk(res, chunk);

            if (!canContinue) {
                return;
            }

            firstArticle = false;
        }

        if (!res.destroyed && !res.writableEnded) {
            res.end(firstArticle ? "[]" : "\n]\n");
        }
    } catch (error) {
        return handleExportError(error, res, next);
    }
}
