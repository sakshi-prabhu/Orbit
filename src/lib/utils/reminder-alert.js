// How a reminder gets your attention on this device: its sound and vibration.
// Runs in the browser only.
//
// A website can't give a notification its own sound: when Orbit is closed, the
// phone or computer plays its usual notification sound. So when a reminder
// arrives, public/sw.js asks the open Orbit pages whether one of them can play
// Orbit's sound instead (listenForReminders below).
//
// The choice is kept on this device, not in the database, so a phone and a
// laptop can differ. It's in the Cache storage because the service worker can't
// read localStorage. public/sw.js reads the same place and has the same
// defaults: change both together.
import { isAppleTouch } from "./install";

const SETTINGS_CACHE = "orbit-settings";
const SETTINGS_KEY = "/reminder-alert.json";
const DEFAULTS = { sound: "orbit", vibrate: true };
const VIBRATION = [200, 100, 200]; // buzz, pause, buzz (milliseconds)

export async function loadAlert() {
  const saved = await (await caches.open(SETTINGS_CACHE)).match(SETTINGS_KEY);
  return { ...DEFAULTS, ...(saved && (await saved.json())) };
}

export async function saveAlert(alert) {
  await (await caches.open(SETTINGS_CACHE)).put(SETTINGS_KEY, Response.json(alert));
}

// The last notifications this device got, newest first, written by public/sw.js:
// [{ sentAt, receivedAt, orbitSound }], times in milliseconds.
export async function loadPushLog() {
  const saved = await (await caches.open(SETTINGS_CACHE)).match("/push-log.json");
  return saved ? saved.json() : [];
}

// --- Sounds --------------------------------------------------------------------
// Made from notes, so there are no sound files to download.
// at = when the note starts and length = how long it rings, both in seconds.
// fadeIn: how long it takes to reach full loudness (0.01 if left out).
// overtones: quieter, higher copies of the note, which give each sound its character.
export const SOUNDS = {
  orbit: {
    label: "Orbit (default)",
    overtones: [[1, 1], [2, 0.25]],
    notes: [
      { hz: 587, at: 0, length: 0.5 },
      { hz: 880, at: 0.16, length: 0.9 },
    ],
  },
  soft: {
    label: "Soft chime",
    fadeIn: 0.06, // starts gently instead of being struck
    overtones: [[1, 1], [2, 0.08]],
    notes: [
      { hz: 523, at: 0, length: 1.1 },
      { hz: 392, at: 0.35, length: 1.4 },
    ],
  },
  marimba: {
    label: "Marimba",
    overtones: [[1, 1], [4, 0.3]],
    notes: [
      { hz: 523, at: 0, length: 0.3 },
      { hz: 659, at: 0.13, length: 0.3 },
      { hz: 784, at: 0.26, length: 0.3 },
      { hz: 1047, at: 0.39, length: 0.5 },
    ],
  },
};

let audio = null;
let sleepTimer;

// Browsers only allow sound after you've clicked or typed on the page, so this
// runs on the first click or key. Returns true if sound can be played now.
async function wakeAudio() {
  if (!audio) {
    if (!navigator.userActivation?.hasBeenActive) return false;
    audio = new AudioContext();
  }
  await audio.resume();
  // Rest again when the sound is over, to save battery.
  clearTimeout(sleepTimer);
  sleepTimer = setTimeout(() => audio.suspend(), 4000);
  return audio.state === "running";
}

export async function playSound(name) {
  if (name === "silent") return;
  // A sound that no longer exists may still be saved on a device: use the default.
  const sound = SOUNDS[name] ?? SOUNDS[DEFAULTS.sound];
  if (!(await wakeAudio())) return;
  for (const { hz, at, length } of sound.notes) {
    for (const [times, loudness] of sound.overtones) {
      const start = audio.currentTime + 0.03 + at;
      const tone = audio.createOscillator();
      const volume = audio.createGain();
      tone.frequency.value = hz * times;
      // A quick or gentle start, then fading away.
      volume.gain.setValueAtTime(0.0001, start);
      volume.gain.exponentialRampToValueAtTime(0.25 * loudness, start + (sound.fadeIn ?? 0.01));
      volume.gain.exponentialRampToValueAtTime(0.0001, start + length);
      tone.connect(volume).connect(audio.destination);
      tone.start(start);
      tone.stop(start + length);
    }
  }
}

// Android phones can vibrate from a website; iPhones and computers can't.
export function vibrate() {
  navigator.vibrate?.(VIBRATION);
}

// On a phone that's locked or showing another app, leave the sound to the phone's own
// notification: a hidden page there may be put to sleep before it plays, and can't
// vibrate. On a computer a page in the background can play as usual.
function hiddenOnPhone() {
  return document.hidden && (/Android/.test(navigator.userAgent) || isAppleTouch());
}

// Answers the service worker when a reminder arrives. Returns a function that stops it.
export function listenForReminders() {
  if (!("serviceWorker" in navigator)) return () => {};

  const unlock = () => wakeAudio().catch(() => {});
  const answer = async ({ data, ports }) => {
    if (data?.type === "can-you-play") {
      ports[0].postMessage(!hiddenOnPhone() && (await wakeAudio().catch(() => false)));
    } else if (data?.type === "play") {
      playSound(data.sound);
      if (data.vibrate) vibrate();
    }
  };
  window.addEventListener("pointerup", unlock, { once: true });
  window.addEventListener("keydown", unlock, { once: true });
  navigator.serviceWorker.addEventListener("message", answer);
  navigator.serviceWorker.startMessages();
  return () => {
    window.removeEventListener("pointerup", unlock);
    window.removeEventListener("keydown", unlock);
    navigator.serviceWorker.removeEventListener("message", answer);
  };
}
