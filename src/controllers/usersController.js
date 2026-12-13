import { users } from "../data/users.js";

const allowedRoles = ["Administrator", "Editor", "User"];

let nextUserId = Math.max(0, ...users.map((user) => user.id)) + 1;

// Validate and normalize user data.
function validateUserData(body = {}) {
    const { name, email, role } = body ?? {};

    if (
        typeof name !== "string" ||
        typeof email !== "string" ||
        typeof role !== "string"
    ) {
        return {
            error: "Name, email and role are required.",
        };
    }

    const normalizedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedRole = role.trim();

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (normalizedName.length < 2 || normalizedName.length > 100) {
        return {
            error: "Name must contain between 2 and 100 characters.",
        };
    }

    if (!emailPattern.test(normalizedEmail) || normalizedEmail.length > 254) {
        return {
            error: "Enter a valid email address.",
        };
    }

    if (!allowedRoles.includes(normalizedRole)) {
        return {
            error: "Invalid user role.",
        };
    }

    return {
        data: {
            name: normalizedName,
            email: normalizedEmail,
            role: normalizedRole,
        },
    };
}

// Render all users.
export const getUsers = (req, res) => {
    return res.render("pug/users.pug", {
        title: "Users",
        users,
    });
};

// Render a single user.
export const getUserById = (req, res) => {
    const id = Number(req.params.userId);

    const user = users.find((item) => item.id === id);

    if (!user) {
        return res.status(404).type("text").send("User not found");
    }

    return res.render("pug/user.pug", {
        title: "User Profile",
        user,
    });
};

// Create a new user.
export const createUser = (req, res) => {
    const { data, error } = validateUserData(req.body);

    if (error) {
        return res.status(400).json({
            success: false,
            message: error,
        });
    }

    const existingUser = users.find(
        (user) => user.email.toLowerCase() === data.email,
    );

    if (existingUser) {
        return res.status(409).json({
            success: false,
            message: "Email is already in use.",
        });
    }

    const newUser = {
        id: nextUserId++,
        ...data,
    };

    users.push(newUser);

    return res.status(201).location(`/users/${newUser.id}`).json({
        success: true,
        message: "User created successfully.",
        user: newUser,
    });
};

// Update an existing user.
export const updateUser = (req, res) => {
    const id = Number(req.params.userId);

    const user = users.find((item) => item.id === id);

    if (!user) {
        return res.status(404).json({
            success: false,
            message: "User not found.",
        });
    }

    const { data, error } = validateUserData(req.body);

    if (error) {
        return res.status(400).json({
            success: false,
            message: error,
        });
    }

    const existingUser = users.find(
        (item) => item.id !== id && item.email.toLowerCase() === data.email,
    );

    if (existingUser) {
        return res.status(409).json({
            success: false,
            message: "Email is already in use.",
        });
    }

    Object.assign(user, data);

    return res.status(200).json({
        success: true,
        message: "User updated successfully.",
        user,
    });
};

// Delete an existing user.
export const deleteUser = (req, res) => {
    const id = Number(req.params.userId);

    const index = users.findIndex((item) => item.id === id);

    if (index === -1) {
        return res.status(404).json({
            success: false,
            message: "User not found.",
        });
    }

    const [deletedUser] = users.splice(index, 1);

    return res.status(200).json({
        success: true,
        message: "User deleted successfully.",
        user: deletedUser,
    });
};
