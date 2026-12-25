"use client";
// The Today page: only the chat, filling the screen. It's what Orbit opens with.
// Tasks, events, reminders and habits have their own pages in the menu.
//
// On a phone the keyboard covers the bottom of the page, and with it the question
// box. So while it's open, the chat is made to end just above it.
import { useEffect, useRef } from "react";
import Chat from "@/components/assistant/Chat";

// The screen's height minus the phone's top bar and bottom menu (or, on bigger
// screens, just the space around the page).
const FILL_SCREEN =
  "mx-auto flex max-w-3xl flex-col h-[calc(100dvh-9.8125rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] md:h-[calc(100dvh-4rem)]";

export default function TodayView({ name, today }) {
  const box = useRef(null);

  // visualViewport is the part of the page that can really be seen: it gets
  // smaller when the keyboard opens, while the page itself stays the same size.
  useEffect(() => {
    const visible = window.visualViewport;
    if (!visible) return;
    function fit() {
      const element = box.current;
      if (!element) return;
      // Browser bars hiding or showing change the height a little; a keyboard, a lot.
      // Zooming in also makes the visible part smaller, so that doesn't count.
      const keyboardOpen = visible.scale < 1.05 && window.innerHeight - visible.height > 150;
      const bottom = visible.offsetTop + visible.height - element.getBoundingClientRect().top;
      element.style.height = keyboardOpen ? `${Math.max(bottom - 12, 200)}px` : "";
    }
    fit();
    visible.addEventListener("resize", fit);
    visible.addEventListener("scroll", fit);
    return () => {
      visible.removeEventListener("resize", fit);
      visible.removeEventListener("scroll", fit);
    };
  }, []);

  return (
    <div ref={box} className={FILL_SCREEN}>
      <h1 className="sr-only">Today</h1>
      <Chat name={name} today={today} />
    </div>
  );
}

export function TodaySkeleton() {
  return (
    <div className={`${FILL_SCREEN} animate-pulse justify-end gap-3`}>
      <div className="h-14 rounded-2xl bg-zinc-100 dark:bg-zinc-900" />
      <div className="mx-auto h-4 w-2/3 rounded bg-zinc-100 dark:bg-zinc-900" />
    </div>
  );
}
