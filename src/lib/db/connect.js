// One shared MongoDB connection for the whole server.
//
// Every API route calls `await connectDB()` before it touches a model.
// The first call opens the connection; every later call reuses it.
//
// Why the `global` cache? In development, Next.js reloads your files every
// time you save. Without the cache, each reload would open a brand-new
// connection and you would soon have hundreds of them. `global` survives
// those reloads, so the connection is made only once.
import "server-only"; // build error if a browser component ever imports this
import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI;

let cached = global._mongoose;
if (!cached) {
  cached = global._mongoose = { conn: null, promise: null };
}

export async function connectDB() {
  if (!MONGODB_URI) {
    throw new Error("MONGODB_URI is missing. Add it to .env.local (see .env.example).");
  }

  // Already connected: hand back the same connection.
  if (cached.conn) return cached.conn;

  // Not connected yet: start connecting, unless another request already started.
  if (!cached.promise) {
    cached.promise = mongoose.connect(MONGODB_URI, {
      // Fail fast with an error instead of queueing queries while disconnected.
      bufferCommands: false,
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (err) {
    // Forget the failed attempt so the next request can try again.
    cached.promise = null;
    throw err;
  }
  return cached.conn;
}
