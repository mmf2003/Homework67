// Return protected resource for authenticated users.
export function getProtectedResource(req, res) {
    return res.status(200).json({
        success: true,
        message: "Access to protected route granted.",
        authenticated: true,
        user: {
            id: req.user.id,
            name: req.user.name,
            email: req.user.email,
            role: req.user.role,
        },
    });
}
