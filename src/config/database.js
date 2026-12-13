import mongoose from "mongoose";

// Connect to MongoDB Atlas.
export async function connectDatabase() {
    const uri = process.env.MONGODB_URI;

    if (!uri) {
        throw new Error("MONGODB_URI is not defined.");
    }

    await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 10000,
    });

    console.log("MongoDB connected successfully.");
    console.log(`Database: ${mongoose.connection.name}`);

    return mongoose.connection;
}

// Disconnect from MongoDB.
export async function disconnectDatabase() {
    await mongoose.disconnect();

    console.log("MongoDB disconnected.");
}
