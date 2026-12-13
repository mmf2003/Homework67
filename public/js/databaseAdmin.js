"use strict";

const API_URL = "/database/api/articles";

const $ = (id) => document.getElementById(id);

const state = {
    articles: [],
    selectedIds: new Set(),
    page: 1,
    totalPages: 1,
    limit: 12,
    search: "",
    articleMode: "create",
    bulkMode: "create",
    deleteIds: [],
    loading: false,
};

const ARTICLE_FIELDS = [
    "title",
    "description",
    "content",
    "author",
    "category",
];

// API CLIENT

async function request(url, options = {}) {
    const response = await fetch(url, {
        ...options,

        credentials: "same-origin",

        headers: {
            Accept: "application/json",
            ...(options.body ? { "Content-Type": "application/json" } : {}),
            ...options.headers,
        },
    });

    let data;

    try {
        data = await response.json();
    } catch {
        throw new Error(`Invalid server response (${response.status}).`);
    }

    if (!response.ok || data.success === false) {
        throw new Error(data.message || `Request failed (${response.status}).`);
    }

    return data;
}

// NOTIFICATIONS

function showNotification(message, type = "success") {
    const notification = $("notification");

    notification.textContent = message;

    notification.className = `admin-notification ${type}`;

    notification.hidden = false;
}

function clearNotification() {
    $("notification").hidden = true;
}

// DATABASE STATUS

function setDatabaseStatus(online) {
    const element = $("databaseStatus");

    element.textContent = online ? "Online" : "Error";

    element.className = online ? "status-online" : "status-error";
}

// LOAD ARTICLES

async function loadArticles() {
    if (state.loading) {
        return;
    }

    state.loading = true;

    $("refreshBtn").disabled = true;
    $("previousPageBtn").disabled = true;
    $("nextPageBtn").disabled = true;

    try {
        const params = new URLSearchParams({
            page: String(state.page),
            limit: String(state.limit),
            sort: "id_asc",
        });

        if (state.search) {
            params.set("search", state.search);
        }

        const result = await request(`${API_URL}?${params.toString()}`);

        state.articles = result.articles;

        state.page = result.pagination.page;

        state.totalPages = result.pagination.totalPages;

        state.selectedIds.clear();

        $("totalArticles").textContent = result.pagination.totalArticles;

        $("pageInfo").textContent = `Page ${state.page} of ${state.totalPages}`;

        setDatabaseStatus(true);

        renderArticles();
    } catch (error) {
        setDatabaseStatus(false);

        showNotification(error.message, "error");

        state.articles = [];
        state.selectedIds.clear();

        renderArticles();
    } finally {
        state.loading = false;

        $("refreshBtn").disabled = false;

        $("previousPageBtn").disabled = state.page <= 1;

        $("nextPageBtn").disabled = state.page >= state.totalPages;
    }
}

// SAFE DOM HELPERS

function createCell(text) {
    const cell = document.createElement("td");

    cell.textContent = text ?? "";

    return cell;
}

function createActionButton(label, className, handler) {
    const button = document.createElement("button");

    button.type = "button";

    button.className = `admin-btn ${className}`;

    button.textContent = label;

    button.addEventListener("click", handler);

    return button;
}

// RENDER TABLE

function renderArticles() {
    const tbody = $("articlesTableBody");

    tbody.replaceChildren();

    if (state.articles.length === 0) {
        const row = document.createElement("tr");

        const cell = createCell("No articles found.");

        cell.colSpan = 6;

        row.append(cell);

        tbody.append(row);

        updateSelection();

        return;
    }

    for (const article of state.articles) {
        const row = document.createElement("tr");

        // Checkbox

        const checkboxCell = document.createElement("td");

        const checkbox = document.createElement("input");

        checkbox.type = "checkbox";

        checkbox.checked = state.selectedIds.has(article.id);

        checkbox.dataset.articleId = String(article.id);

        checkbox.setAttribute("aria-label", `Select article ${article.id}`);

        checkbox.addEventListener("change", () => {
            if (checkbox.checked) {
                state.selectedIds.add(article.id);
            } else {
                state.selectedIds.delete(article.id);
            }

            updateSelection();
        });

        checkboxCell.append(checkbox);

        // Category

        const categoryCell = document.createElement("td");

        const category = document.createElement("span");

        category.className = "admin-category";

        category.textContent = article.category;

        categoryCell.append(category);

        // Actions

        const actionsCell = document.createElement("td");

        const actions = document.createElement("div");

        actions.className = "admin-table-actions";

        actions.append(
            createActionButton("Edit", "admin-btn-primary", () =>
                openArticleDialog("edit", article),
            ),

            createActionButton("Replace", "admin-btn-warning", () =>
                openArticleDialog("replace", article),
            ),

            createActionButton("Delete", "admin-btn-danger", () =>
                openDeleteDialog([article.id]),
            ),
        );

        actionsCell.append(actions);

        row.append(
            checkboxCell,
            createCell(article.id),
            createCell(article.title),
            createCell(article.author),
            categoryCell,
            actionsCell,
        );

        tbody.append(row);
    }

    updateSelection();
}

// SELECTION

function updateSelection() {
    const count = state.selectedIds.size;

    $("selectedCount").textContent = count;

    $("bulkUpdateBtn").disabled = count === 0;

    $("bulkDeleteBtn").disabled = count === 0;

    $("selectAll").disabled = state.articles.length === 0;

    $("selectAll").checked =
        state.articles.length > 0 && count === state.articles.length;

    $("selectAll").indeterminate = count > 0 && count < state.articles.length;
}

$("selectAll").addEventListener("change", (event) => {
    state.selectedIds.clear();

    if (event.target.checked) {
        for (const article of state.articles) {
            state.selectedIds.add(article.id);
        }
    }

    renderArticles();
});

// ARTICLE FORM

function openArticleDialog(mode, article = null) {
    state.articleMode = mode;

    $("articleForm").reset();

    $("articleFormError").textContent = "";

    $("articleId").readOnly = mode !== "create";

    const titles = {
        create: "Create Article",
        edit: "Edit Article",
        replace: "Replace Article",
    };

    $("articleDialogTitle").textContent = titles[mode];

    $("saveArticleBtn").textContent =
        mode === "replace" ? "Replace Document" : "Save Article";

    if (article) {
        $("articleId").value = article.id;

        $("articleTitle").value = article.title;

        $("articleDescription").value = article.description;

        $("articleContent").value = article.content;

        $("articleAuthor").value = article.author;

        $("articleCategory").value = article.category;
    }

    $("articleDialog").showModal();
}

function getArticleFormData() {
    return {
        id: Number($("articleId").value),

        title: $("articleTitle").value.trim(),

        description: $("articleDescription").value.trim(),

        content: $("articleContent").value.trim(),

        author: $("articleAuthor").value.trim(),

        category: $("articleCategory").value.trim(),
    };
}

async function runFormOperation(form, errorElement, dialog, operation) {
    const submitButton = form.querySelector('button[type="submit"]');

    submitButton.disabled = true;

    errorElement.textContent = "";

    try {
        const result = await operation();

        dialog.close();

        showNotification(result.message || "Operation completed.");

        await loadArticles();
    } catch (error) {
        errorElement.textContent = error.message;
    } finally {
        submitButton.disabled = false;
    }
}

$("articleForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    const article = getArticleFormData();

    await runFormOperation(
        event.currentTarget,
        $("articleFormError"),
        $("articleDialog"),

        async () => {
            // INSERT ONE

            if (state.articleMode === "create") {
                return request(API_URL, {
                    method: "POST",
                    body: JSON.stringify(article),
                });
            }

            const { id, ...fields } = article;

            // UPDATE ONE

            if (state.articleMode === "edit") {
                const original = state.articles.find((item) => item.id === id);

                const updates = Object.fromEntries(
                    ARTICLE_FIELDS.filter(
                        (field) => fields[field] !== original?.[field],
                    ).map((field) => [field, fields[field]]),
                );

                if (Object.keys(updates).length === 0) {
                    throw new Error("No changes detected.");
                }

                return request(`${API_URL}/${id}`, {
                    method: "PATCH",
                    body: JSON.stringify(updates),
                });
            }

            // REPLACE ONE

            return request(`${API_URL}/${id}`, {
                method: "PUT",
                body: JSON.stringify(fields),
            });
        },
    );
});

// BULK CREATE

function openBulkCreateDialog() {
    state.bulkMode = "create";

    $("bulkDialogTitle").textContent = "Bulk Create Articles";

    $("bulkDescription").textContent =
        "Enter an array of new articles. " +
        "Use unique IDs that do not exist in the database.";

    $("bulkFormError").textContent = "";

    const example = {
        articles: [
            {
                id: 101,
                title: "MongoDB Fundamentals",
                description: "Learn MongoDB fundamentals.",
                content: "MongoDB stores data in documents.",
                author: "John Smith",
                category: "Database",
            },
            {
                id: 102,
                title: "Advanced MongoDB",
                description: "Learn advanced database queries.",
                content: "MongoDB supports powerful query operations.",
                author: "Emma Wilson",
                category: "Database",
            },
        ],
    };

    $("bulkJson").value = JSON.stringify(example, null, 4);

    $("bulkDialog").showModal();
}

// BULK UPDATE

function openBulkUpdateDialog() {
    if (state.selectedIds.size === 0) {
        return;
    }

    state.bulkMode = "update";

    $("bulkDialogTitle").textContent = "Bulk Update Articles";

    $("bulkDescription").textContent =
        "Update selected articles. " +
        "Only include fields that need to be changed.";

    $("bulkFormError").textContent = "";

    const example = {
        ids: [...state.selectedIds],

        updates: {
            category: "Updated Category",
        },
    };

    $("bulkJson").value = JSON.stringify(example, null, 4);

    $("bulkDialog").showModal();
}

$("bulkForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    await runFormOperation(
        event.currentTarget,
        $("bulkFormError"),
        $("bulkDialog"),

        async () => {
            let body;

            try {
                body = JSON.parse($("bulkJson").value);
            } catch {
                throw new Error("Invalid JSON format.");
            }

            if (state.bulkMode === "update") {
                if (!body || typeof body !== "object" || Array.isArray(body)) {
                    throw new Error("Request body must be an object.");
                }

                body.ids = [...state.selectedIds];
            }

            return request(`${API_URL}/bulk`, {
                method: state.bulkMode === "create" ? "POST" : "PATCH",

                body: JSON.stringify(body),
            });
        },
    );
});

// DELETE OPERATIONS

function openDeleteDialog(ids) {
    if (ids.length === 0) {
        return;
    }

    state.deleteIds = [...ids];

    $("deleteFormError").textContent = "";

    $("deleteDescription").textContent =
        `Delete ${ids.length} article(s)? ` +
        `Selected IDs: ${ids.join(", ")}.`;

    $("deleteDialog").showModal();
}

$("deleteForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    await runFormOperation(
        event.currentTarget,
        $("deleteFormError"),
        $("deleteDialog"),

        async () => {
            const ids = state.deleteIds;

            // DELETE ONE

            if (ids.length === 1) {
                return request(`${API_URL}/${ids[0]}`, {
                    method: "DELETE",
                    body: JSON.stringify({}),
                });
            }

            // DELETE MANY

            return request(`${API_URL}/bulk`, {
                method: "DELETE",

                body: JSON.stringify({
                    ids,
                }),
            });
        },
    );
});

// SEARCH

$("searchForm").addEventListener("submit", (event) => {
    event.preventDefault();

    if (state.loading) {
        return;
    }

    state.search = $("searchInput").value.trim();

    state.page = 1;

    clearNotification();

    loadArticles();
});

$("resetSearchBtn").addEventListener("click", () => {
    if (state.loading) {
        return;
    }

    $("searchInput").value = "";

    state.search = "";

    state.page = 1;

    clearNotification();

    loadArticles();
});

// PAGINATION

$("previousPageBtn").addEventListener("click", () => {
    if (!state.loading && state.page > 1) {
        state.page--;

        loadArticles();
    }
});

$("nextPageBtn").addEventListener("click", () => {
    if (!state.loading && state.page < state.totalPages) {
        state.page++;

        loadArticles();
    }
});

// TOOLBAR EVENTS

$("createBtn").addEventListener("click", () => openArticleDialog("create"));

$("bulkCreateBtn").addEventListener("click", openBulkCreateDialog);

$("bulkUpdateBtn").addEventListener("click", openBulkUpdateDialog);

$("bulkDeleteBtn").addEventListener("click", () =>
    openDeleteDialog([...state.selectedIds]),
);

$("refreshBtn").addEventListener("click", () => {
    clearNotification();

    loadArticles();
});

// CLOSE DIALOGS

document.querySelectorAll("[data-close]").forEach((button) => {
    button.addEventListener("click", () => {
        const dialog = $(button.dataset.close);

        const submitButton = dialog.querySelector('button[type="submit"]');

        if (!submitButton.disabled) {
            dialog.close();
        }
    });
});

document.querySelectorAll(".admin-dialog").forEach((dialog) => {
    dialog.addEventListener("cancel", (event) => {
        const submitButton = dialog.querySelector('button[type="submit"]');

        if (submitButton.disabled) {
            event.preventDefault();
        }
    });
});

// INITIALIZATION

loadArticles();
