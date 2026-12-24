"use client";
// Tells the server this device's time zone when it isn't the one saved, so habit
// and task notifications come at the right time (src/lib/push/daily.js).
// After travelling, opening Orbit once is enough. Shows nothing.
import { useEffect } from "react";
import { saveTimeZone } from "@/app/actions/account";

export default function SaveTimeZone({ saved }) {
  useEffect(() => {
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
    if (timeZone && timeZone !== saved) saveTimeZone(timeZone).catch(() => {}); // tried again on the next visit
  }, [saved]);
  return null;
}
