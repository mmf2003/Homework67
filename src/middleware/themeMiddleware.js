export function themeMiddleware(req, res, next) {
    const savedTheme = req.cookies?.theme;

    // Use light theme by default.
    const theme = savedTheme === "dark" ? "dark" : "light";

    // Make theme available in PUG and EJS templates.
    res.locals.theme = theme;

    // Preserve the current URL and query parameters.
    res.locals.currentPath = req.originalUrl;

    next();
}
