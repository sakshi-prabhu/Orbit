// The home page "/" has no content of its own: it sends the user straight to Today.
// (Matches "start_url": "/today" in public/manifest.json.)
import { redirect } from "next/navigation";

export default function Home() {
  redirect("/today");
}
