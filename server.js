import "dotenv/config";

import app from "./src/app.js";

import { connectDatabase, disconnectDatabase } from "./src/config/database.js";

import { seedAdmin } from "./src/config/seedAdmin.js";

const PORT = process.env.PORT || 3000;

async function startServer() {
    try {
        // Connect to MongoDB Atlas.
        await connectDatabase();

        // Initialize administrator.
        await seedAdmin();

        // Start Express server.
        const server = app.listen(PORT, () => {
            console.log(`Server running at http://localhost:${PORT}`);
        });

        // Graceful shutdown.
        async function shutdown(signal) {
            console.log(`\n${signal} received. Shutting down...`);

            server.close(async (error) => {
                try {
                    await disconnectDatabase();

                    if (error) {
                        throw error;
                    }

                    console.log("Server stopped successfully.");

                    process.exit(0);
                } catch (error) {
                    console.error("Shutdown error:", error.message);

                    process.exit(1);
                }
            });
        }

        process.once("SIGINT", () => shutdown("SIGINT"));
        process.once("SIGTERM", () => shutdown("SIGTERM"));
    } catch (error) {
        console.error("Failed to start server:", error.message);

        await disconnectDatabase().catch(() => {});

        process.exit(1);
    }
}

startServer();
