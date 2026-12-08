// The home page "/" has no content of its own: it sends the user straight to the calendar.
// (Matches "start_url": "/calendar" in public/manifest.json.)
import { redirect } from "next/navigation";

export default function Home() {
  redirect("/calendar");
}
