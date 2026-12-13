export function setTheme(req, res) {
    const { theme, redirectTo } = req.body ?? {};

    if (theme !== "light" && theme !== "dark") {
        return res.status(400).send("Invalid theme");
    }

    res.cookie("theme", theme, {
        maxAge: 30 * 24 * 60 * 60 * 1000,
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
    });

    const allowedPages =
        /^\/(?:(?:users|articles)(?:\/\d+)?|database\/(?:articles(?:\/\d+)?|analytics|admin|benchmark)|auth\/(?:register|login|profile))$/;

    let redirectPath = "/users";

    if (
        typeof redirectTo === "string" &&
        redirectTo.startsWith("/") &&
        !redirectTo.startsWith("//") &&
        !redirectTo.includes("\\")
    ) {
        try {
            const baseUrl = "http://localhost";
            const url = new URL(redirectTo, baseUrl);

            if (url.origin === baseUrl && allowedPages.test(url.pathname)) {
                redirectPath = url.pathname + url.search;
            }
        } catch {
            redirectPath = "/users";
        }
    }

    return res.redirect(303, redirectPath);
}
