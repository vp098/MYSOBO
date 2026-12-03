/*
 * Launch splash (markup and styles are inline in index.html so it shows before
 * the bundle loads). It fades out once the app has rendered its first screen.
 * In the installed app and on phones it stays at least MIN_MS on the first open of a
 * session so the logo is seen rather than flashed; reloads and desktop browsers
 * drop it as soon as the app is ready.
 * MAX_MS is a safety net so a slow request can never trap anyone behind it.
 */
const MIN_MS = 600;
const SEEN_KEY = "mysobo-splash-seen";
const firstOpen = (() => {
  try {
    if (sessionStorage.getItem(SEEN_KEY)) return false;
    sessionStorage.setItem(SEEN_KEY, "1");
  } catch { /* private mode: treat as first open */ }
  return true;
})();
const MAX_MS = 6000;
const started = performance.now();

function isAppLike() {
  const standalone = window.matchMedia("(display-mode: standalone)").matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return standalone || window.matchMedia("(pointer: coarse) and (max-width: 1024px)").matches;
}

let hidden = false;
export function hideSplash() {
  const splash = document.getElementById("splash");
  if (hidden || !splash) return;
  hidden = true;
  const wait = firstOpen && isAppLike() ? Math.max(0, MIN_MS - (performance.now() - started)) : 0;
  window.setTimeout(() => {
    splash.classList.add("done");
    splash.setAttribute("aria-hidden", "true");
    window.setTimeout(() => splash.remove(), 400);
  }, wait);
}

/** Hide once React has painted its first frame (two animation frames after render). */
export function hideSplashAfterFirstPaint() {
  requestAnimationFrame(() => requestAnimationFrame(hideSplash));
  window.setTimeout(hideSplash, MAX_MS);
}
