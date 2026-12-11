"use client";
// The interactive calendar: month grid + the selected day's list + the event form.
import { useMemo, useState, useSyncExternalStore } from "react";
import MonthGrid from "./MonthGrid";
import DayAgenda from "./DayAgenda";
import EventForm from "./EventForm";
import { dayString, localDayOf } from "@/lib/utils/dates";

// true once we're running in the browser, false while the server renders.
// "Today" and the local day of a timed event depend on the user's time zone,
// which only the browser knows, so we wait for it before drawing the grid.
const noSubscribe = () => () => {};
function useIsBrowser() {
  return useSyncExternalStore(noSubscribe, () => true, () => false);
}

export default function CalendarView({ month, days, events, tasks }) {
  const isBrowser = useIsBrowser();
  if (!isBrowser) return <CalendarSkeleton />;
  return <Calendar month={month} days={days} events={events} tasks={tasks} />;
}

function Calendar({ month, days, events, tasks }) {
  const today = dayString();
  const [selectedDay, setSelectedDay] = useState(today.startsWith(month) ? today : `${month}-01`);
  // null = form closed; { day } = new event on that day; { event } = editing that event.
  const [form, setForm] = useState(null);

  // For each day, the events and tasks that fall on it: { "2026-12-11": { events: [], tasks: [] } }
  const byDay = useMemo(() => groupByDay(days, events, tasks), [days, events, tasks]);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <MonthGrid
        month={month}
        days={days}
        today={today}
        byDay={byDay}
        selectedDay={selectedDay}
        onSelectDay={setSelectedDay}
        onOpenEvent={(event) => setForm({ event })}
      />
      <DayAgenda
        day={selectedDay}
        items={byDay[selectedDay]}
        onAddEvent={() => setForm({ day: selectedDay })}
        onOpenEvent={(event) => setForm({ event })}
      />
      {form && <EventForm event={form.event} day={form.day} onClose={() => setForm(null)} />}
    </div>
  );
}

// An event shows on every day from its first to its last day.
function eventDays(event) {
  if (event.allDay) return [event.start.slice(0, 10), event.end.slice(0, 10)];
  return [localDayOf(new Date(event.start)), localDayOf(new Date(event.end))];
}

function groupByDay(days, events, tasks) {
  const byDay = Object.fromEntries(days.map((d) => [d, { events: [], tasks: [] }]));
  for (const event of events) {
    const [first, last] = eventDays(event);
    for (const day of days) {
      if (day >= first && day <= last) byDay[day].events.push(event);
    }
  }
  for (const task of tasks) byDay[task.dueDate]?.tasks.push(task);

  // All-day events first, then by start time.
  for (const day of days) {
    byDay[day].events.sort((a, b) => (a.allDay !== b.allDay ? (a.allDay ? -1 : 1) : a.start < b.start ? -1 : 1));
  }
  return byDay;
}

export function CalendarSkeleton() {
  return (
    <div className="grid animate-pulse gap-6 lg:grid-cols-[1fr_20rem]">
      <div className="h-[28rem] rounded-xl bg-zinc-100 dark:bg-zinc-900" />
      <div className="h-48 rounded-xl bg-zinc-100 dark:bg-zinc-900" />
    </div>
  );
}
