/*
 * Launch splash (markup and styles are inline in index.html so it shows before
 * the bundle loads). It fades out once the app has rendered its first screen.
 * In the installed app and on phones it stays at least MIN_MS so the logo is
 * seen rather than flashed; on desktop browsers it goes as soon as the app is ready.
 * MAX_MS is a safety net so a slow request can never trap anyone behind it.
 */
const MIN_MS = 900;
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
  const wait = isAppLike() ? Math.max(0, MIN_MS - (performance.now() - started)) : 0;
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
