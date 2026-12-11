"use client";
// The month: a header with arrows, then one box per day.
// Phones show coloured dots in each box; bigger screens show event titles.
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { COLOR_STYLES } from "./colors";
import { WEEK_STARTS_ON, monthLabel, shiftMonth } from "@/lib/utils/dates";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const ORDERED_WEEKDAYS = [...WEEKDAYS.slice(WEEK_STARTS_ON), ...WEEKDAYS.slice(0, WEEK_STARTS_ON)];
const MAX_CHIPS = 3; // titles shown per day box before "+N more"

export default function MonthGrid({ month, days, today, byDay, selectedDay, onSelectDay, onOpenEvent }) {
  const thisMonth = today.slice(0, 7);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <h2 className="flex-1 text-lg font-semibold">{monthLabel(month)}</h2>
        {month !== thisMonth && (
          <Link
            href={`/calendar?month=${thisMonth}`}
            className="rounded-lg border border-zinc-200 px-3 py-1.5 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            Today
          </Link>
        )}
        <NavArrow href={`/calendar?month=${shiftMonth(month, -1)}`} label="Previous month">
          <ChevronLeft size={18} />
        </NavArrow>
        <NavArrow href={`/calendar?month=${shiftMonth(month, 1)}`} label="Next month">
          <ChevronRight size={18} />
        </NavArrow>
      </div>

      <div className="overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800">
        <div className="grid grid-cols-7 border-b border-zinc-200 bg-zinc-50 text-center text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
          {ORDERED_WEEKDAYS.map((w) => (
            <div key={w} className="py-2">{w}</div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {days.map((day, i) => (
            <DayCell
              key={day}
              day={day}
              items={byDay[day]}
              inMonth={day.startsWith(month)}
              isToday={day === today}
              isSelected={day === selectedDay}
              lastColumn={i % 7 === 6}
              lastRow={i >= days.length - 7}
              onSelect={() => onSelectDay(day)}
              onOpenEvent={onOpenEvent}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

function NavArrow({ href, label, children }) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="rounded-lg border border-zinc-200 p-1.5 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
    >
      {children}
    </Link>
  );
}

function DayCell({ day, items, inMonth, isToday, isSelected, lastColumn, lastRow, onSelect, onOpenEvent }) {
  const all = [
    ...items.events.map((e) => ({ kind: "event", key: e.id, item: e })),
    ...items.tasks.map((t) => ({ kind: "task", key: t.id, item: t })),
  ];
  const hidden = all.length - MAX_CHIPS;

  return (
    // A div, not a <button>, because it contains buttons of its own (the event titles).
    // role/tabIndex/onKeyDown make it work like a button for keyboard users too.
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onSelect())}
      aria-label={`${day}${all.length ? `, ${all.length} item${all.length > 1 ? "s" : ""}` : ""}`}
      aria-pressed={isSelected}
      className={`flex min-h-14 cursor-pointer flex-col gap-1 p-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 md:min-h-28 md:p-1.5
        ${lastColumn ? "" : "border-r"} ${lastRow ? "" : "border-b"} border-zinc-200 dark:border-zinc-800
        ${isSelected ? "bg-indigo-50 dark:bg-indigo-500/10" : "hover:bg-zinc-50 dark:hover:bg-zinc-900"}
        ${inMonth ? "" : "text-zinc-400 dark:text-zinc-600"}`}
    >
      <span
        className={`flex h-6 w-6 items-center justify-center self-center rounded-full text-xs font-medium md:self-start
          ${isToday ? "bg-indigo-600 text-white" : ""}`}
      >
        {Number(day.slice(8))}
      </span>

      {/* Phones: just dots. */}
      {all.length > 0 && (
        <div className="flex flex-wrap justify-center gap-0.5 md:hidden">
          {all.slice(0, 4).map(({ kind, key, item }) => (
            <span
              key={key}
              className={`h-1.5 w-1.5 rounded-full ${kind === "event" ? COLOR_STYLES[item.color].dot : "bg-zinc-400"}`}
            />
          ))}
        </div>
      )}

      {/* Bigger screens: titles. */}
      <div className="hidden flex-col gap-0.5 md:flex">
        {all.slice(0, MAX_CHIPS).map(({ kind, key, item }) =>
          kind === "event" ? (
            <button
              key={key}
              onClick={(e) => {
                e.stopPropagation(); // open the event without also selecting the day
                onOpenEvent(item);
              }}
              className={`truncate rounded px-1.5 py-0.5 text-left text-xs ${COLOR_STYLES[item.color].chip} hover:brightness-95`}
            >
              {!item.allDay && <span className="mr-1 opacity-70">{formatTime(item.start)}</span>}
              {item.title}
            </button>
          ) : (
            <span
              key={key}
              className={`truncate rounded border border-dashed border-zinc-300 px-1.5 py-0.5 text-xs dark:border-zinc-600 ${item.done ? "text-zinc-400 line-through" : ""}`}
            >
              {item.title}
            </span>
          )
        )}
        {hidden > 0 && <span className="px-1.5 text-xs text-zinc-500">+{hidden} more</span>}
      </div>
    </div>
  );
}

export function formatTime(iso) {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
