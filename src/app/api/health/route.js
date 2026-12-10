// GET /api/health: a quick check that the server can reach the database.
// Open http://localhost:3000/api/health in the browser to test it.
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
    return Response.json({ ok: true, database: mongoose.connection.name });
  } catch (err) {
    return Response.json({ ok: false, error: err.message }, { status: 503 });
  }
}
