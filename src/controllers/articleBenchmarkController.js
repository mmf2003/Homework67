import { runArticleBenchmark } from "../services/articleBenchmarkService.js";

export async function getDatabaseBenchmark(req, res, next) {
    try {
        const data = await runArticleBenchmark(req.query ?? {});

        res.setHeader("Cache-Control", "no-store");

        return res.status(200).json({
            success: true,

            source: "MongoDB Atlas",

            type: "performance-benchmark",

            data,
        });
    } catch (error) {
        return next(error);
    }
}
