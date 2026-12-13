const API_URL = "/database/api/benchmark";

const HISTORY_KEY = "homework67.benchmarkHistory.v1";

const MAX_HISTORY = 20;

const METHODS = ["array", "cursor", "aggregation"];

const LABELS = {
    array: "Array",
    cursor: "Cursor",
    aggregation: "Aggregation",
};

const COLORS = {
    array: "#3b82f6",
    cursor: "#8b5cf6",
    aggregation: "#16a34a",
};

const form = document.getElementById("benchmarkForm");

const runButton = document.getElementById("runBenchmark");

const loadingElement = document.getElementById("benchmarkLoading");

const statusElement = document.getElementById("benchmarkStatus");

const errorElement = document.getElementById("benchmarkError");

const resultsElement = document.getElementById("benchmarkResults");

const timerElement = document.getElementById("benchmarkTimer");

let running = false;

let currentResult = null;

let history = loadHistory();

const formatter = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 3,
});

// HELPERS

function formatNumber(value) {
    return formatter.format(Number(value));
}

function formatTime(milliseconds) {
    if (milliseconds >= 1000) {
        return `${(milliseconds / 1000).toFixed(2)} s`;
    }

    return `${milliseconds.toFixed(2)} ms`;
}

function setText(id, value) {
    document.getElementById(id).textContent = value;
}

function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text !== undefined) {
        element.textContent = text;
    }

    return element;
}

// RESULT VALIDATION

function isValidResult(data) {
    if (
        !data ||
        !Array.isArray(data.results) ||
        data.results.length !== METHODS.length
    ) {
        return false;
    }

    const numericFields = [
        "executionTimeMs",
        "documentsProcessed",
        "documentsPerSecond",
        "sampledPeakHeapIncreaseMb",
        "totalContentLength",
        "averageContentLength",
        "heapBeforeMb",
        "heapAfterMb",
        "heapDeltaMb",
        "rssDeltaMb",
    ];

    return (
        Number.isFinite(data.batchSize) &&
        Number.isFinite(data.availableDocuments) &&
        Number.isFinite(data.requestedDocuments) &&
        typeof data.resultsMatch === "boolean" &&
        METHODS.every((method) => {
            const result = data.results.find((item) => item?.method === method);

            return (
                result &&
                numericFields.every((field) => Number.isFinite(result[field]))
            );
        })
    );
}

// HISTORY STORAGE

function loadHistory() {
    try {
        const stored = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]");

        if (!Array.isArray(stored)) {
            return [];
        }

        return stored
            .filter(
                (entry) =>
                    entry &&
                    typeof entry.createdAt === "string" &&
                    isValidResult(entry.data),
            )
            .slice(0, MAX_HISTORY);
    } catch {
        return [];
    }
}

function saveHistory() {
    try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(history));

        return true;
    } catch {
        return false;
    }
}

function addHistory(data) {
    history.unshift({
        createdAt: new Date().toISOString(),
        data,
    });

    history = history.slice(0, MAX_HISTORY);

    const saved = saveHistory();

    renderHistory();

    return saved;
}

// RENDER HISTORY

function renderHistory() {
    const container = document.getElementById("benchmarkHistory");

    container.replaceChildren();

    if (!history.length) {
        const row = createElement("tr");

        const cell = createElement(
            "td",
            "analytics-empty",
            "No benchmark runs yet.",
        );

        cell.colSpan = 8;

        row.append(cell);

        container.append(row);

        return;
    }

    history.forEach((entry) => {
        const { data } = entry;

        const row = createElement("tr");

        const results = Object.fromEntries(
            data.results.map((result) => [result.method, result]),
        );

        const values = [
            new Date(entry.createdAt).toLocaleString(),

            formatNumber(results.array.documentsProcessed),

            formatNumber(data.batchSize),

            formatTime(results.array.executionTimeMs),

            formatTime(results.cursor.executionTimeMs),

            formatTime(results.aggregation.executionTimeMs),
        ];

        for (const value of values) {
            row.append(createElement("td", "", value));
        }

        row.append(
            createElement(
                "td",

                data.resultsMatch ? "benchmark-match" : "benchmark-mismatch",

                data.resultsMatch ? "Match" : "Mismatch",
            ),
        );

        const actionCell = createElement("td");

        const button = createElement(
            "button",
            "analytics-button secondary benchmark-history-button",
            "View",
        );

        button.type = "button";

        button.disabled = running;

        button.addEventListener("click", () => {
            if (running) {
                return;
            }

            renderResults(data);

            updateStatus(data, "Historical benchmark result");

            resultsElement.scrollIntoView({
                behavior: "smooth",
                block: "start",
            });
        });

        actionCell.append(button);

        row.append(actionCell);

        container.append(row);
    });
}

// CHARTS

function renderChart(containerId, results, field, unit) {
    const container = document.getElementById(containerId);

    container.replaceChildren();

    const maximum = Math.max(
        0.001,
        ...results.map((result) => Number(result[field])),
    );

    for (const result of results) {
        const value = Number(result[field]);

        const row = createElement("div", "analytics-chart-row");

        const label = createElement("div", "analytics-chart-label");

        label.append(
            createElement("span", "", LABELS[result.method]),

            createElement("strong", "", `${formatNumber(value)} ${unit}`),
        );

        const track = createElement("div", "analytics-chart-track");

        const bar = createElement("div", "analytics-chart-bar");

        bar.style.width = `${Math.max(0, (value / maximum) * 100)}%`;

        bar.style.backgroundColor = COLORS[result.method];

        bar.setAttribute("aria-hidden", "true");

        track.append(bar);

        row.append(label, track);

        container.append(row);
    }
}

// DETAILED TABLE

function renderTable(results) {
    const container = document.getElementById("benchmarkTable");

    container.replaceChildren();

    const metrics = [
        ["Documents Processed", "documentsProcessed", ""],

        ["Execution Time", "executionTimeMs", "ms"],

        ["Documents per Second", "documentsPerSecond", ""],

        ["Heap Before", "heapBeforeMb", "MB"],

        ["Heap After", "heapAfterMb", "MB"],

        ["Heap Delta", "heapDeltaMb", "MB"],

        ["Sampled Peak Heap Increase", "sampledPeakHeapIncreaseMb", "MB"],

        ["RSS Delta", "rssDeltaMb", "MB"],

        ["Total Content Length", "totalContentLength", ""],

        ["Average Content Length", "averageContentLength", ""],
    ];

    for (const [label, field, unit] of metrics) {
        const row = createElement("tr");

        row.append(createElement("td", "", label));

        for (const result of results) {
            const value = `${formatNumber(result[field])} ${unit}`.trim();

            row.append(createElement("td", "", value));
        }

        container.append(row);
    }
}

// OPTIMIZATION

function calculateSavings(baseline, optimized) {
    if (baseline <= 0) {
        return "N/A";
    }

    return ((1 - optimized / baseline) * 100).toFixed(2) + "%";
}

function renderOptimization(array, cursor, aggregation) {
    setText(
        "cursorSavings",

        calculateSavings(
            array.sampledPeakHeapIncreaseMb,
            cursor.sampledPeakHeapIncreaseMb,
        ),
    );

    setText(
        "aggregationSavings",

        calculateSavings(
            array.sampledPeakHeapIncreaseMb,
            aggregation.sampledPeakHeapIncreaseMb,
        ),
    );

    const speedRatio =
        aggregation.executionTimeMs > 0
            ? (array.executionTimeMs / aggregation.executionTimeMs).toFixed(2) +
              "×"
            : "N/A";

    setText("aggregationSpeed", speedRatio);
}

// RENDER RESULTS

function renderResults(data) {
    if (!isValidResult(data)) {
        throw new Error("Invalid benchmark response.");
    }

    const results = METHODS.map((method) =>
        data.results.find((result) => result.method === method),
    );

    const [array, cursor, aggregation] = results;

    currentResult = data;

    for (const result of results) {
        setText(`${result.method}Time`, formatTime(result.executionTimeMs));

        setText(
            `${result.method}Memory`,

            `${formatNumber(
                result.sampledPeakHeapIncreaseMb,
            )} MB peak heap increase`,
        );
    }

    setText("processedDocuments", formatNumber(array.documentsProcessed));

    setText("availableDocuments", formatNumber(data.availableDocuments));

    setText("resultBatchSize", formatNumber(data.batchSize));

    setText("gcStatus", data.garbageCollectionEnabled ? "Enabled" : "Disabled");

    renderChart("executionChart", results, "executionTimeMs", "ms");

    renderChart("memoryChart", results, "sampledPeakHeapIncreaseMb", "MB");

    renderChart("throughputChart", results, "documentsPerSecond", "docs/s");

    renderOptimization(array, cursor, aggregation);

    renderTable(results);

    resultsElement.hidden = false;
}

// STATUS

function updateStatus(data, prefix) {
    const processed = data.results.find(
        (result) => result.method === "array",
    ).documentsProcessed;

    const messages = [
        prefix,

        data.resultsMatch ? "All results match" : "Results mismatch",

        `${formatNumber(processed)} documents`,
    ];

    if (processed < data.requestedDocuments) {
        messages.push(
            `Only ${processed} of ` +
                `${data.requestedDocuments} requested documents processed`,
        );
    }

    statusElement.classList.toggle(
        "benchmark-warning",

        !data.resultsMatch || processed < data.requestedDocuments,
    );

    statusElement.textContent = messages.join(" · ");
}

// RUN BENCHMARK

async function runBenchmark() {
    if (running) {
        return;
    }

    const params = new URLSearchParams(new FormData(form));

    running = true;

    runButton.disabled = true;

    form.elements.namedItem("limit").disabled = true;

    form.elements.namedItem("batchSize").disabled = true;

    document.getElementById("clearHistory").disabled = true;

    errorElement.hidden = true;

    loadingElement.hidden = false;

    resultsElement.hidden = true;

    statusElement.classList.remove("benchmark-warning");

    statusElement.textContent = "Running benchmark on MongoDB Atlas...";

    timerElement.textContent = "0.0 s";

    renderHistory();

    const startedAt = performance.now();

    const timer = setInterval(() => {
        const elapsed = (performance.now() - startedAt) / 1000;

        timerElement.textContent = `${elapsed.toFixed(1)} s`;
    }, 100);

    try {
        const response = await fetch(`${API_URL}?${params.toString()}`, {
            headers: {
                Accept: "application/json",
            },

            credentials: "same-origin",

            cache: "no-store",
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Benchmark failed.");
        }

        renderResults(result.data);

        const saved = addHistory(result.data);

        updateStatus(result.data, "Benchmark completed");

        if (!saved) {
            statusElement.textContent +=
                " · Browser history could not be saved";
        }
    } catch (error) {
        errorElement.textContent = error.message;

        errorElement.hidden = false;

        statusElement.textContent = "Benchmark failed.";
    } finally {
        clearInterval(timer);

        running = false;

        loadingElement.hidden = true;

        runButton.disabled = false;

        form.elements.namedItem("limit").disabled = false;

        form.elements.namedItem("batchSize").disabled = false;

        document.getElementById("clearHistory").disabled = false;

        renderHistory();
    }
}

// DOWNLOAD HELPER

function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download = filename;

    document.body.append(link);

    link.click();

    link.remove();

    setTimeout(() => {
        URL.revokeObjectURL(url);
    }, 1000);
}

// JSON EXPORT

function exportJson() {
    if (!currentResult) {
        return;
    }

    downloadFile(
        "benchmark-results.json",

        JSON.stringify(currentResult, null, 2),

        "application/json",
    );
}

// CSV EXPORT

function escapeCsv(value) {
    return `"${String(value).replaceAll('"', '""')}"`;
}

function exportCsv() {
    if (!currentResult) {
        return;
    }

    const columns = [
        "method",
        "documentsProcessed",
        "executionTimeMs",
        "documentsPerSecond",
        "heapBeforeMb",
        "heapAfterMb",
        "heapDeltaMb",
        "sampledPeakHeapIncreaseMb",
        "rssDeltaMb",
        "totalContentLength",
        "averageContentLength",
    ];

    const rows = [["batchSize", "requestedDocuments", ...columns].join(",")];

    for (const result of currentResult.results) {
        const values = [
            currentResult.batchSize,

            currentResult.requestedDocuments,

            ...columns.map((column) => result[column]),
        ];

        rows.push(values.map(escapeCsv).join(","));
    }

    downloadFile(
        "benchmark-results.csv",

        "\uFEFF" + rows.join("\r\n"),

        "text/csv;charset=utf-8",
    );
}

// EVENTS

form.addEventListener("submit", (event) => {
    event.preventDefault();

    runBenchmark();
});

document
    .getElementById("exportBenchmarkJson")
    .addEventListener("click", exportJson);

document
    .getElementById("exportBenchmarkCsv")
    .addEventListener("click", exportCsv);

document.getElementById("clearHistory").addEventListener("click", () => {
    if (running) {
        return;
    }

    if (!window.confirm("Clear benchmark history?")) {
        return;
    }

    history = [];

    const saved = saveHistory();

    renderHistory();

    statusElement.textContent = saved
        ? "Benchmark history cleared."
        : "History cleared in memory, but browser storage failed.";
});

// INITIALIZE

renderHistory();
