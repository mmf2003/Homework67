const API_URL = "/database/api/analytics/dashboard";

const COLORS = [
    "#3b82f6",
    "#8b5cf6",
    "#22c55e",
    "#f59e0b",
    "#06b6d4",
    "#ec4899",
    "#6366f1",
    "#14b8a6",
];

const form = document.getElementById("analyticsFilters");

const statusElement = document.getElementById("analyticsStatus");

const errorElement = document.getElementById("analyticsError");

const contentElement = document.getElementById("analyticsContent");

const refreshButton = document.getElementById("refreshAnalytics");

let activeController = null;

let appliedParams = new URLSearchParams();

const numberFormatter = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
});

// FORMAT NUMBERS

function formatNumber(value) {
    return numberFormatter.format(Number(value) || 0);
}

// UPDATE TEXT

function setText(id, value) {
    document.getElementById(id).textContent = formatNumber(value);
}

// CREATE DOM ELEMENT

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

// GET FILTER PARAMETERS

function getFilterParams() {
    const formData = new FormData(form);

    const params = new URLSearchParams();

    for (const [key, value] of formData) {
        const normalized = String(value).trim();

        if (normalized) {
            params.set(key, normalized);
        }
    }

    return params;
}

// RESTORE FILTERS FROM URL

function restoreFilters() {
    const params = new URLSearchParams(window.location.search);

    for (const name of ["search", "category", "author", "limit"]) {
        const value = params.get(name);

        if (value === null) {
            continue;
        }

        const field = form.elements.namedItem(name);

        if (name === "limit") {
            const allowed = Array.from(field.options, (option) => option.value);

            if (!allowed.includes(value)) {
                continue;
            }
        }

        field.value = value;
    }
}

// UPDATE PAGE URL

function updatePageUrl(params) {
    const query = params.toString();

    const url = window.location.pathname + (query ? `?${query}` : "");

    window.history.replaceState(null, "", url);

    // Preserve filters when switching theme.

    const redirectInput = document.querySelector(
        '.theme-form input[name="redirectTo"]',
    );

    if (redirectInput) {
        redirectInput.value = url;
    }
}

// RENDER SUMMARY

function renderSummary(summary) {
    setText("totalArticles", summary.totalArticles);

    setText("uniqueAuthors", summary.uniqueAuthors);

    setText("uniqueCategories", summary.uniqueCategories);

    setText("averageContentLength", summary.averageContentLength);

    setText("totalContentLength", summary.totalContentLength);

    setText("averageArticlesPerAuthor", summary.averageArticlesPerAuthor);
}

// RENDER CONTENT STATISTICS

function renderContent(content) {
    setText("minContentLength", content.minContentLength);

    setText("maxContentLength", content.maxContentLength);

    setText("averageTitleLength", content.averageTitleLength);

    setText("averageDescriptionLength", content.averageDescriptionLength);
}

// RENDER BAR CHART

function renderChart(containerId, items, labelKey, totalArticles) {
    const container = document.getElementById(containerId);

    container.replaceChildren();

    if (!items.length) {
        container.append(
            createElement("p", "analytics-empty", "No matching data found."),
        );

        return;
    }

    const maximum = Math.max(1, ...items.map((item) => item.articleCount));

    items.forEach((item, index) => {
        const row = createElement("div", "analytics-chart-row");

        const label = createElement("div", "analytics-chart-label");

        const percentage =
            totalArticles > 0 ? (item.articleCount / totalArticles) * 100 : 0;

        label.append(
            createElement("span", "", item[labelKey] ?? "Unknown"),

            createElement(
                "strong",
                "",
                `${formatNumber(item.articleCount)} ` +
                    `(${formatNumber(percentage)}%)`,
            ),
        );

        const track = createElement("div", "analytics-chart-track");

        const bar = createElement("div", "analytics-chart-bar");

        bar.style.width = `${(item.articleCount / maximum) * 100}%`;

        bar.style.backgroundColor = COLORS[index % COLORS.length];

        bar.setAttribute("aria-hidden", "true");

        track.append(bar);

        row.append(label, track);

        container.append(row);
    });
}

// RENDER TABLE

function renderTable(containerId, items, columns) {
    const container = document.getElementById(containerId);

    container.replaceChildren();

    if (!items.length) {
        const row = createElement("tr");

        const cell = createElement(
            "td",
            "analytics-empty",
            "No matching data found.",
        );

        cell.colSpan = columns.length;

        row.append(cell);

        container.append(row);

        return;
    }

    const fragment = document.createDocumentFragment();

    for (const item of items) {
        const row = createElement("tr");

        for (const column of columns) {
            const value = item[column];

            const text =
                typeof value === "number"
                    ? formatNumber(value)
                    : (value ?? "—");

            row.append(createElement("td", "", text));
        }

        fragment.append(row);
    }

    container.append(fragment);
}

// UPDATE EXPORT LINKS

function updateExportLinks(params) {
    const exportParams = new URLSearchParams(params);

    // Analytics limit controls ranking size.
    // Export limit controls document count.

    exportParams.delete("limit");

    exportParams.set("limit", "100000");

    exportParams.set("batchSize", "100");

    const query = exportParams.toString();

    document.getElementById("exportCsv").href =
        `/database/api/cursor/export/csv?${query}`;

    document.getElementById("exportJson").href =
        `/database/api/cursor/export/json?${query}`;

    document.getElementById("viewAnalyticsApi").href =
        `${API_URL}?${params.toString()}`;
}

// RENDER COMPLETE DASHBOARD

function renderDashboard(data) {
    const { summary, categories, authors, content } = data;

    renderSummary(summary);

    renderContent(content);

    renderChart(
        "categoriesChart",
        categories,
        "category",
        summary.totalArticles,
    );

    renderChart("authorsChart", authors, "author", summary.totalArticles);

    renderTable("categoriesTable", categories, [
        "category",
        "articleCount",
        "uniqueAuthors",
        "totalContentLength",
        "averageContentLength",
    ]);

    renderTable("authorsTable", authors, [
        "author",
        "articleCount",
        "uniqueCategories",
        "totalContentLength",
        "averageContentLength",
    ]);
}

// LOAD ANALYTICS

async function loadAnalytics(params) {
    activeController?.abort();

    const controller = new AbortController();

    activeController = controller;

    errorElement.hidden = true;

    contentElement.hidden = true;

    statusElement.textContent = "Loading analytics from MongoDB Atlas...";

    try {
        const response = await fetch(`${API_URL}?${params.toString()}`, {
            signal: controller.signal,

            headers: {
                Accept: "application/json",
            },

            cache: "no-store",
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Failed to load analytics.");
        }

        // Ignore outdated requests.

        if (controller !== activeController) {
            return;
        }

        renderDashboard(result.data);

        appliedParams = new URLSearchParams(params);

        updateExportLinks(appliedParams);

        updatePageUrl(appliedParams);

        contentElement.hidden = false;

        const time = new Date().toLocaleTimeString();

        statusElement.textContent = `MongoDB connected · Analytics updated at ${time}`;
    } catch (error) {
        if (error.name === "AbortError" || controller !== activeController) {
            return;
        }

        errorElement.textContent = error.message;

        errorElement.hidden = false;

        statusElement.textContent = "Unable to load analytics.";
    } finally {
        if (controller === activeController) {
            activeController = null;
        }
    }
}

// FORM EVENTS

form.addEventListener("submit", (event) => {
    event.preventDefault();

    loadAnalytics(getFilterParams());
});

form.addEventListener("reset", (event) => {
    event.preventDefault();

    form.elements.namedItem("search").value = "";

    form.elements.namedItem("category").value = "";

    form.elements.namedItem("author").value = "";

    form.elements.namedItem("limit").value = "10";

    loadAnalytics(getFilterParams());
});

refreshButton.addEventListener("click", () => {
    loadAnalytics(getFilterParams());
});

// INITIALIZE

restoreFilters();

loadAnalytics(getFilterParams());
