// Works out streaks from a habit's list of ticked days ("YYYY-MM-DD" text, any order).
// Streaks are never stored, so ticking or unticking an old day always gives the right answer.
import { addDays } from "./dates";

// Days in a row up to now. If today isn't ticked yet, the streak still counts
// up to yesterday: you have until the end of the day to keep it going.
export function currentStreak(days, today) {
  const ticked = new Set(days);
  let day = ticked.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (ticked.has(day)) {
    count++;
    day = addDays(day, -1);
  }
  return count;
}

// The longest run of days in a row, ever.
export function bestStreak(days) {
  let best = 0;
  let run = 0;
  let previous = null;
  for (const day of [...new Set(days)].sort()) {
    run = previous && addDays(previous, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return best;
}
