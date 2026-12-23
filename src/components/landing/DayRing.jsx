// The picture on the front page: a sample day drawn as an orbit.
// Noon is at the top, morning on the left, evening on the right. The coloured
// part of the ring is the day so far, and the moon on it (like the one in
// Orbit's icon) is "now".
//
// It's plain SVG made on the server, so it needs no JavaScript in the browser.
// The movement when the page opens is in globals.css (day-ring-*).
const CENTER = { x: 300, y: 250 };
const RADIUS = 150;

// Only events and reminders have a time in Orbit; tasks and habits are counted in the middle.
const ITEMS = [
  { hour: 7.5, time: "07:30", title: "Take vitamins", kind: "reminder" },
  { hour: 10.5, time: "10:30", title: "Dentist", kind: "event" },
  { hour: 14, time: "14:00", title: "Team call", kind: "event" },
  { hour: 17, time: "17:00", title: "Pay rent", kind: "reminder" },
  { hour: 20, time: "20:00", title: "Dinner out", kind: "event" },
];

// An hour of the day -> a point on a circle. Rounded, so the numbers stay short.
function pointAt(hour, radius = RADIUS) {
  const angle = ((hour - 12) * 15 * Math.PI) / 180; // 24 hours = 360 degrees
  return {
    x: Math.round(CENTER.x + radius * Math.sin(angle)),
    y: Math.round(CENTER.y - radius * Math.cos(angle)),
  };
}

export default function DayRing() {
  const sunrise = pointAt(6);
  const noon = pointAt(12);

  return (
    <svg
      viewBox="0 44 600 376"
      role="img"
      aria-label="A sample day in Orbit: vitamins at 07:30, dentist at 10:30, team call at 14:00, rent at 17:00 and dinner at 20:00, with 3 tasks due and 2 of 3 habits done."
      className="h-auto w-full"
    >
      <circle cx={CENTER.x} cy={CENTER.y} r={RADIUS} fill="none" strokeWidth="3" className="stroke-zinc-200 dark:stroke-zinc-800" />
      {/* pathLength="1" lets the CSS draw the line from 0 to 1 without knowing its real length. */}
      <path
        d={`M${sunrise.x} ${sunrise.y} A${RADIUS} ${RADIUS} 0 0 1 ${noon.x} ${noon.y}`}
        pathLength="1"
        fill="none"
        strokeWidth="5"
        strokeLinecap="round"
        className="day-ring-line stroke-indigo-600 dark:stroke-indigo-400"
      />

      {ITEMS.map((item) => {
        const dot = pointAt(item.hour);
        const label = pointAt(item.hour, RADIUS + 20);
        // Near the top the ring runs sideways, so those labels sit higher to clear their dot.
        const lift = Math.abs(item.hour - 12) <= 2 ? 20 : 0;
        const anchor = item.hour < 12 ? "end" : "start";
        return (
          <g key={item.time}>
            <circle
              cx={dot.x}
              cy={dot.y}
              r="9"
              strokeWidth="4"
              className={`stroke-indigo-600 dark:stroke-indigo-400 ${item.kind === "event" ? "fill-indigo-600 dark:fill-indigo-400" : "fill-background"}`}
            />
            <text x={label.x} y={label.y - 6 - lift} textAnchor={anchor} fontSize="21" className="fill-zinc-500 tabular-nums dark:fill-zinc-400">{item.time}</text>
            <text x={label.x} y={label.y + 18 - lift} textAnchor={anchor} fontSize="22" fontWeight="500" className="fill-foreground">{item.title}</text>
          </g>
        );
      })}

      <circle cx={noon.x} cy={noon.y} r="15" strokeWidth="5" className="day-ring-moon fill-indigo-200 stroke-indigo-600 dark:stroke-indigo-400" />

      <text x={CENTER.x} y={CENTER.y - 8} textAnchor="middle" fontSize="26" fontWeight="600" className="fill-foreground">3 tasks due</text>
      <text x={CENTER.x} y={CENTER.y + 24} textAnchor="middle" fontSize="22" className="fill-zinc-500 dark:fill-zinc-400">2 of 3 habits done</text>
    </svg>
  );
}
