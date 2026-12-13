// Authentication middleware for API routes.
export function requireAuth(req, res, next) {
    if (req.isAuthenticated() && req.user) {
        return next();
    }

    return res.status(401).json({
        success: false,
        message: "Authentication required.",
    });
}

// Authentication middleware for HTML pages.
export function requirePageAuth(req, res, next) {
    if (req.isAuthenticated() && req.user) {
        return next();
    }

    return res.redirect(303, "/auth/login");
}
