"use client";
// true once we're running in the browser, false while the server renders.
// Anything that depends on the user's time zone ("today", "3:00 PM") must wait
// for this, because only the browser knows the time zone. Drawing it on the
// server would show the server's time and then flicker to the right one.
import { useSyncExternalStore } from "react";

const noSubscribe = () => () => {};

export function useIsBrowser() {
  return useSyncExternalStore(noSubscribe, () => true, () => false);
}
