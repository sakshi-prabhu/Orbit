// How this browser relates to installing Orbit. Browser only: call these after
// useIsBrowser() says true. Used by the Install card and the Install button.

// Already open as an installed app, not in a browser tab?
export function runsAsApp() {
  return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
}

// iPhones and iPads: a website can't open an install box there, only explain the steps.
// iPads say they're Macs, but Macs have no touch screen.
export function isAppleTouch() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}
