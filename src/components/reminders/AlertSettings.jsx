"use client";
// Choose the sound and vibration of reminders on this device.
// Picking one plays it, so you hear what you'll get.
import { useEffect, useId, useState } from "react";
import { Play } from "lucide-react";
import { loadAlert, playSound, saveAlert, SOUNDS, vibrate } from "@/lib/utils/reminder-alert";

export default function AlertSettings() {
  const selectId = useId(); // this card is on two pages, Reminders and Settings
  const [alert, setAlert] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    loadAlert().then(setAlert, () => setError(true));
  }, []);

  function change(changes) {
    const next = { ...alert, ...changes };
    setAlert(next);
    setError(false);
    saveAlert(next).catch(() => setError(true));
    if (changes.sound) playSound(changes.sound);
    if (changes.vibrate) vibrate();
  }

  if (error && !alert) return null; // storage is switched off in this browser; the defaults are used
  if (!alert) return <div className="h-20" aria-hidden />;
  const silent = alert.sound === "silent";

  return (
    <div className="flex flex-col gap-3 border-t border-zinc-200 pt-3 text-sm dark:border-zinc-800">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={selectId} className="mr-auto font-medium">Reminder sound</label>
        <select
          id={selectId}
          value={alert.sound}
          onChange={(e) => change({ sound: e.target.value })}
          className="rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-zinc-900 outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        >
          {Object.entries(SOUNDS).map(([name, { label }]) => (
            <option key={name} value={name}>{label}</option>
          ))}
          <option value="silent">Silent</option>
        </select>
        <button
          onClick={() => playSound(alert.sound)}
          disabled={silent}
          aria-label="Play the sound"
          className="rounded-lg p-2 hover:bg-zinc-100 disabled:opacity-40 dark:hover:bg-zinc-800"
        >
          <Play size={16} />
        </button>
      </div>

      {/* Computers and iPhones can't vibrate from a website, so only touch devices that can see this. */}
      {"vibrate" in navigator && navigator.maxTouchPoints > 0 && (
        <label className={`flex items-center justify-between gap-2 font-medium ${silent ? "opacity-50" : ""}`}>
          Vibrate
          <input
            type="checkbox"
            checked={alert.vibrate && !silent}
            disabled={silent}
            onChange={(e) => change({ vibrate: e.target.checked })}
            className="h-4 w-4 accent-indigo-600"
          />
        </label>
      )}

      <p className="text-xs text-zinc-500">
        {silent
          ? "Reminders ask your device for no sound or vibration. Some phones follow their own settings instead."
          : "Orbit's sound plays while Orbit is open. When it's closed, your device's own notification sound and vibration settings are used."}
      </p>
      {error && <p role="alert" className="text-xs text-red-600">That didn&apos;t save on this device.</p>}
    </div>
  );
}
