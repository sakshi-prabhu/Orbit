// GET /api/health: a quick check that the server can reach the database.
// Open http://localhost:3000/api/health in the browser to test it.
// Anyone can open this address, so it only says yes or no. The reason for a
// problem goes to the server's log.
import { connection } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db/connect";

export async function GET() {
  // Wait for a real request. Without this, Next.js would try to run the
  // check once at build time and save the answer.
  await connection();

  try {
    await connectDB();
    await mongoose.connection.db.admin().ping();
    return Response.json({ ok: true });
  } catch (err) {
    console.error("[health] The database can't be reached:", err.message);
    return Response.json({ ok: false }, { status: 503 });
  }
}
