const form = document.querySelector("#user-form");

if (form) {
    const userId = document.querySelector("#user-id");
    const userName = document.querySelector("#user-name");
    const userEmail = document.querySelector("#user-email");
    const userRole = document.querySelector("#user-role");

    const submitButton = document.querySelector("#submit-user");
    const cancelButton = document.querySelector("#cancel-edit");
    const message = document.querySelector("#user-message");

    // Display operation result.
    function showMessage(text, type = "success") {
        message.textContent = text;
        message.className = `user-message ${type}`;
        message.hidden = false;
    }

    // Reset the user form.
    function resetForm() {
        form.reset();

        userId.value = "";

        submitButton.textContent = "Create User";
        cancelButton.hidden = true;
        message.hidden = true;
    }

    // Send API request.
    async function sendRequest(url, method, body) {
        const options = {
            method,
            credentials: "same-origin",
            headers: {
                "Content-Type": "application/json",
            },
        };

        if (body) {
            options.body = JSON.stringify(body);
        }

        const response = await fetch(url, options);

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(
                data.message || `Request failed: ${response.status}`,
            );
        }

        return data;
    }

    // Create or update a user.
    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const id = userId.value;

        const body = {
            name: userName.value.trim(),
            email: userEmail.value.trim(),
            role: userRole.value,
        };

        const method = id ? "PUT" : "POST";
        const url = id ? `/users/${id}` : "/users";

        submitButton.disabled = true;
        cancelButton.disabled = true;

        try {
            const result = await sendRequest(url, method, body);

            showMessage(result.message);

            window.setTimeout(() => {
                window.location.reload();
            }, 700);
        } catch (error) {
            showMessage(error.message, "error");

            submitButton.disabled = false;
            cancelButton.disabled = false;
        }
    });

    // Cancel editing.
    cancelButton.addEventListener("click", resetForm);

    // Handle edit buttons.
    document.querySelectorAll('[data-action="edit"]').forEach((button) => {
        button.addEventListener("click", () => {
            userId.value = button.dataset.id;
            userName.value = button.dataset.name;
            userEmail.value = button.dataset.email;
            userRole.value = button.dataset.role;

            submitButton.textContent = "Save Changes";
            cancelButton.hidden = false;
            message.hidden = true;

            form.scrollIntoView({
                behavior: "smooth",
                block: "center",
            });

            userName.focus();
        });
    });

    // Handle delete buttons.
    document.querySelectorAll('[data-action="delete"]').forEach((button) => {
        button.addEventListener("click", async () => {
            const confirmed = window.confirm(
                "Are you sure you want to delete this user?",
            );

            if (!confirmed) {
                return;
            }

            button.disabled = true;

            try {
                const result = await sendRequest(
                    `/users/${button.dataset.id}`,
                    "DELETE",
                );

                showMessage(result.message);

                window.setTimeout(() => {
                    window.location.reload();
                }, 700);
            } catch (error) {
                showMessage(error.message, "error");
                button.disabled = false;

                form.scrollIntoView({
                    behavior: "smooth",
                    block: "center",
                });
            }
        });
    });
}
