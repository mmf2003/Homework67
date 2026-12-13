// Role-based access control middleware.
export function requireRole(...allowedRoles) {
    return (req, res, next) => {
        // Check authentication.
        if (!req.isAuthenticated() || !req.user) {
            return res.status(401).json({
                success: false,
                message: "Authentication required.",
            });
        }

        // Check user role.
        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Access denied. Insufficient permissions.",
            });
        }

        return next();
    };
}
