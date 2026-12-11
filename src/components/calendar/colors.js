// Tailwind classes for each event colour. Written out in full (not built from
// strings like `bg-${color}-500`) because Tailwind only includes classes it can
// find written in the code.
export const COLOR_STYLES = {
  blue: { chip: "bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-200", dot: "bg-blue-500" },
  green: { chip: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200", dot: "bg-emerald-500" },
  red: { chip: "bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-200", dot: "bg-red-500" },
  amber: { chip: "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200", dot: "bg-amber-500" },
  purple: { chip: "bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-200", dot: "bg-violet-500" },
};

export const COLOR_NAMES = Object.keys(COLOR_STYLES);
