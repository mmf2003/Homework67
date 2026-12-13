import { parseArticleProjection } from "./articleProjection.js";

export const DEFAULT_EXPORT_FIELDS = Object.freeze([
    "id",
    "title",
    "description",
    "content",
    "author",
    "category",
    "createdAt",
    "updatedAt",
]);

export function getExportFields(fields) {
    if (fields === undefined) {
        return [...DEFAULT_EXPORT_FIELDS];
    }

    const projection = parseArticleProjection(fields);

    return Object.keys(projection).filter((field) => projection[field] === 1);
}

// CONVERT VALUE TO CSV CELL

export function escapeCsvValue(value) {
    if (value === null || value === undefined) {
        return "";
    }

    let text;

    if (value instanceof Date) {
        text = value.toISOString();
    } else if (typeof value === "object") {
        text = JSON.stringify(value);
    } else {
        text = String(value);
    }

    // Protect spreadsheet applications from formula injection.
    if (typeof value === "string" && /^(?:\s*[=+\-@]|\t|\r|\n)/.test(text)) {
        text = "'" + text;
    }

    // Escape quotes, commas and line breaks.
    if (/[",\r\n]/.test(text)) {
        text = `"${text.replace(/"/g, '""')}"`;
    }

    return text;
}

// CREATE CSV HEADER

export function createCsvHeader(fields) {
    return fields.map(escapeCsvValue).join(",") + "\r\n";
}

// CREATE CSV ROW

export function createCsvRow(article, fields) {
    return (
        fields.map((field) => escapeCsvValue(article[field])).join(",") + "\r\n"
    );
}

// GENERATE EXPORT FILE NAME

export function createExportFilename(extension) {
    const date = new Date().toISOString().slice(0, 10);

    return `articles-${date}.${extension}`;
}
